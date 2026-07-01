import 'dotenv/config';
import Fastify from 'fastify';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import fastifyJwt from '@fastify/jwt';

// 1. Import Swagger documentation plugins
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';

import authRoutes from './routes/auth.js';
import todoRoutes from './routes/todos.js';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });
const fastify = Fastify({ logger: true });

// JWT
fastify.register(fastifyJwt, {
  secret: process.env.JWT_SECRET
});

fastify.decorate('authenticate', async (request, reply) => {
  try {
    await request.jwtVerify();
  } catch (err) {
    reply.code(401).send({ error: 'Unauthorized' });
  }
});

fastify.decorate('prisma', prisma);

fastify.addHook('onClose', async (instance) => {
  await instance.prisma.$disconnect();
});

// Centralized error handler stays perfectly intact
fastify.setErrorHandler((err, request, reply) => {
  fastify.log.error(err);

  if (err.validation) {
    return reply.code(400).send({
      error: 'Validation error',
      details: err.validation
    });
  }

  if (err.code === 'P2002') {
    return reply.code(409).send({ error: 'Email already registered' });
  }
  if (err.code === 'P2025') {
    return reply.code(404).send({ error: 'Record not found' });
  }

  if (err.statusCode === 401) {
    return reply.code(401).send({ error: 'Unauthorized' });
  }

  reply.code(err.statusCode ?? 500).send({
    error: err.message ?? 'Internal server error'
  });
});

fastify.setNotFoundHandler((request, reply) => {
  reply.code(404).send({ error: `Route ${request.method} ${request.url} not found` });
});

/* ==========================================================================
   2. REGISTER SWAGGER PLUGINS (Must happen BEFORE routes are registered)
   ========================================================================== */

// This compiles the endpoints and schemas behind the scenes
await fastify.register(fastifySwagger, {
  openapi: {
    info: {
      title: 'Todo API Documentation',
      description: 'Automated OpenAPI documentation for our Fastify + Prisma 7 backend.',
      version: '1.0.0',
    },
    servers: [{ url: 'http://localhost:3000' }],
    // This tells Swagger how your JWT authentication header works
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Enter your JWT token to access protected todo routes'
        }
      }
    }
  },
});

// This builds the graphical web page
await fastify.register(fastifySwaggerUi, {
  routePrefix: '/docs', // Access via http://localhost:3000/docs
  uiConfig: {
    docExpansion: 'list',
    deepLinking: false
  }
});

/* ========================================================================== */

// Your routes with their clean prefixes
fastify.register(authRoutes, { prefix: '/auth' });
fastify.register(todoRoutes, { prefix: '/todos' });

fastify.get('/', async () => {
  return { status: 'Todo API is up and running' };
});

const start = async () => {
  try {
    await fastify.listen({ port: 3000, host: '0.0.0.0' });
    console.log('🚀 Server listening on http://localhost:3000');
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();