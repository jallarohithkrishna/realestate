const API_URL = (import.meta.env.VITE_AWS_API_URL || '').replace(/\/$/, '');
const COGNITO_REGION = import.meta.env.VITE_AWS_REGION || 'us-east-1';
const COGNITO_CLIENT_ID = import.meta.env.VITE_AWS_COGNITO_CLIENT_ID || '';

export interface AwsUser {
  uid: string;
  email: string | null;
  displayName?: string | null;
  idToken?: string;
}

const STORAGE_KEY = 'realestate_aws_user';
type AuthListener = (user: AwsUser | null) => void;
const listeners = new Set<AuthListener>();

function loadStoredUser(): AwsUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AwsUser) : null;
  } catch {
    return null;
  }
}

function setStoredUser(user: AwsUser | null) {
  if (user) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
  listeners.forEach((cb) => cb(user));
}

async function cognitoRequest(target: string, payload: Record<string, unknown>) {
  if (!COGNITO_CLIENT_ID) {
    throw new Error('VITE_AWS_COGNITO_CLIENT_ID is not configured');
  }
  const res = await fetch(`https://cognito-idp.${COGNITO_REGION}.amazonaws.com/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-amz-json-1.1',
      'X-Amz-Target': `AWSCognitoIdentityProviderService.${target}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || data.__type || 'Cognito request failed');
  }
  return data;
}

export const awsAuth = {
  get currentUser(): AwsUser | null {
    return loadStoredUser();
  },

  onAuthStateChanged(cb: AuthListener): () => void {
    listeners.add(cb);
    cb(loadStoredUser());
    return () => {
      listeners.delete(cb);
    };
  },

  async signUp(email: string, password: string, displayName?: string) {
    return cognitoRequest('SignUp', {
      ClientId: COGNITO_CLIENT_ID,
      Username: email,
      Password: password,
      UserAttributes: [
        { Name: 'email', Value: email },
        ...(displayName ? [{ Name: 'name', Value: displayName }] : []),
      ],
    });
  },

  async confirmSignUp(email: string, code: string) {
    return cognitoRequest('ConfirmSignUp', {
      ClientId: COGNITO_CLIENT_ID,
      Username: email,
      ConfirmationCode: code,
    });
  },

  async signIn(email: string, password: string): Promise<AwsUser> {
    const data = await cognitoRequest('InitiateAuth', {
      AuthFlow: 'USER_PASSWORD_AUTH',
      ClientId: COGNITO_CLIENT_ID,
      AuthParameters: {
        USERNAME: email,
        PASSWORD: password,
      },
    });
    const idToken: string = data.AuthenticationResult?.IdToken || '';
    let uid = email;
    let displayName: string | null = null;
    try {
      const payload = JSON.parse(atob(idToken.split('.')[1]));
      uid = payload.sub || email;
      displayName = payload.name || null;
    } catch {
      // ignore decode errors
    }
    const user: AwsUser = { uid, email, displayName, idToken };
    setStoredUser(user);
    return user;
  },

  async signOut() {
    setStoredUser(null);
  },
};

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (!API_URL) {
    throw new Error('VITE_AWS_API_URL is not configured');
  }
  const user = loadStoredUser();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(user?.idToken ? { Authorization: `Bearer ${user.idToken}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `API error ${res.status}`);
  }
  return res.json();
}

export const awsApi = {
  getProperties: () => apiFetch<any[]>('/properties'),
  getProperty: (id: string) => apiFetch<any>(`/properties/${id}`),
  createProperty: (data: Record<string, unknown>) =>
    apiFetch<any>('/properties', { method: 'POST', body: JSON.stringify(data) }),
  updateProperty: (id: string, data: Record<string, unknown>) =>
    apiFetch<any>(`/properties/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteProperty: (id: string) =>
    apiFetch<any>(`/properties/${id}`, { method: 'DELETE' }),

  getUser: (id: string) => apiFetch<any>(`/users/${id}`),
  saveUser: (id: string, data: Record<string, unknown>) =>
    apiFetch<any>(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  getInquiries: () => apiFetch<any[]>('/inquiries'),
  createInquiry: (data: Record<string, unknown>) =>
    apiFetch<any>('/inquiries', { method: 'POST', body: JSON.stringify(data) }),

  async uploadMediaToS3(file: File): Promise<string> {
    const { uploadUrl, publicUrl } = await apiFetch<{ uploadUrl: string; publicUrl: string }>(
      '/upload-url',
      {
        method: 'POST',
        body: JSON.stringify({ fileName: file.name, contentType: file.type }),
      }
    );
    const putRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
    });
    if (!putRes.ok) {
      throw new Error(`S3 upload failed (${putRes.status})`);
    }
    return publicUrl;
  },
};
