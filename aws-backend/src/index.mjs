import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  ScanCommand,
  GetCommand,
  PutCommand,
  UpdateCommand,
  DeleteCommand,
} from '@aws-sdk/lib-dynamodb';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const s3 = new S3Client({});

const PROPERTIES_TABLE = process.env.PROPERTIES_TABLE;
const USERS_TABLE = process.env.USERS_TABLE;
const INQUIRIES_TABLE = process.env.INQUIRIES_TABLE;
const MEDIA_BUCKET = process.env.MEDIA_BUCKET;
const AWS_REGION = process.env.AWS_REGION || 'us-east-1';

const json = (statusCode, body) => ({
  statusCode,
  headers: {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
  },
  body: JSON.stringify(body),
});

export const handler = async (event) => {
  const method = event.requestContext?.http?.method || event.httpMethod || 'GET';
  const path = event.rawPath || event.path || '/';

  if (method === 'OPTIONS') {
    return json(200, {});
  }

  try {
    const body = event.body ? JSON.parse(event.body) : {};

    // S3 Presigned Upload URL
    if (method === 'POST' && path === '/upload-url') {
      const { fileName, contentType } = body;
      const safeName = (fileName || 'upload.bin').replace(/[^a-zA-Z0-9._-]/g, '_');
      const key = `properties/${Date.now()}-${randomUUID()}-${safeName}`;
      const command = new PutObjectCommand({
        Bucket: MEDIA_BUCKET,
        Key: key,
        ContentType: contentType || 'application/octet-stream',
      });
      const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 });
      const publicUrl = `https://${MEDIA_BUCKET}.s3.${AWS_REGION}.amazonaws.com/${key}`;
      return json(200, { uploadUrl, publicUrl, key });
    }

    // Properties
    if (path === '/properties' && method === 'GET') {
      const res = await ddb.send(new ScanCommand({ TableName: PROPERTIES_TABLE }));
      const items = (res.Items || []).sort(
        (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
      return json(200, items);
    }

    if (path === '/properties' && method === 'POST') {
      const id = body.id || randomUUID();
      const item = {
        ...body,
        id,
        createdAt: body.createdAt || new Date().toISOString(),
      };
      await ddb.send(new PutCommand({ TableName: PROPERTIES_TABLE, Item: item }));
      return json(201, item);
    }

    if (path.startsWith('/properties/')) {
      const id = path.split('/')[2];
      if (!id) return json(400, { error: 'Missing property id' });

      if (method === 'GET') {
        const res = await ddb.send(new GetCommand({ TableName: PROPERTIES_TABLE, Key: { id } }));
        if (!res.Item) return json(404, { error: 'Not found' });
        return json(200, res.Item);
      }

      if (method === 'PATCH' || method === 'PUT') {
        const updates = { ...body };
        delete updates.id;
        const keys = Object.keys(updates);
        if (keys.length === 0) return json(400, { error: 'No fields to update' });

        const expr = 'SET ' + keys.map((k, i) => `#k${i} = :v${i}`).join(', ');
        const names = Object.fromEntries(keys.map((k, i) => [`#k${i}`, k]));
        const values = Object.fromEntries(keys.map((k, i) => [`:v${i}`, updates[k]]));

        const res = await ddb.send(
          new UpdateCommand({
            TableName: PROPERTIES_TABLE,
            Key: { id },
            UpdateExpression: expr,
            ExpressionAttributeNames: names,
            ExpressionAttributeValues: values,
            ReturnValues: 'ALL_NEW',
          })
        );
        return json(200, res.Attributes);
      }

      if (method === 'DELETE') {
        await ddb.send(new DeleteCommand({ TableName: PROPERTIES_TABLE, Key: { id } }));
        return json(200, { deleted: true, id });
      }
    }

    // Users
    if (path.startsWith('/users/')) {
      const id = path.split('/')[2];
      if (!id) return json(400, { error: 'Missing user id' });

      if (method === 'GET') {
        const res = await ddb.send(new GetCommand({ TableName: USERS_TABLE, Key: { id } }));
        if (!res.Item) return json(404, { error: 'Not found' });
        return json(200, res.Item);
      }

      if (method === 'PUT' || method === 'POST') {
        const existing = await ddb.send(new GetCommand({ TableName: USERS_TABLE, Key: { id } }));
        const item = {
          ...(existing.Item || {}),
          ...body,
          id,
          updatedAt: new Date().toISOString(),
        };
        await ddb.send(new PutCommand({ TableName: USERS_TABLE, Item: item }));
        return json(200, item);
      }
    }

    // Inquiries / Leads
    if (path === '/inquiries' && method === 'GET') {
      const res = await ddb.send(new ScanCommand({ TableName: INQUIRIES_TABLE }));
      const items = (res.Items || []).sort(
        (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
      return json(200, items);
    }

    if (path === '/inquiries' && method === 'POST') {
      const id = body.id || randomUUID();
      const item = {
        ...body,
        id,
        createdAt: body.createdAt || new Date().toISOString(),
      };
      await ddb.send(new PutCommand({ TableName: INQUIRIES_TABLE, Item: item }));
      return json(201, item);
    }

    return json(404, { error: `Route not found: ${method} ${path}` });
  } catch (err) {
    console.error('Lambda error:', err);
    return json(500, { error: err instanceof Error ? err.message : 'Internal server error' });
  }
};
