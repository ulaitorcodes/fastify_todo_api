import bcrypt from 'bcrypt';

const SALT_ROUNDS = 10;

const userResponseSchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    email: { type: 'string' },
    createdAt: { type: 'string', format: 'date-time' }
  }
};

async function authRoutes(fastify) {

  // REGISTER
  fastify.post('/register', {
    schema: {
      body: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: {
            type: 'string',
            minLength: 8,
            pattern: '^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d).+$'
          }
        },
        additionalProperties: false
      },
      response: { 201: userResponseSchema }
    }
  }, async (request, reply) => {
    const { email, password } = request.body;

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const newUser = await fastify.prisma.user.create({
      data: { email: email.toLowerCase(), passwordHash }
    });

    return reply.code(201).send(newUser);
  });

  // LOGIN
  fastify.post('/login', {
    schema: {
      body: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string' }
        },
        additionalProperties: false
      }
    }
  }, async (request, reply) => {
    const { email, password } = request.body;

    const user = await fastify.prisma.user.findUnique({
      where: { email: email.toLowerCase() }
    });

    if (!user) {
      return reply.code(401).send({ error: 'Invalid email or password' });
    }

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      return reply.code(401).send({ error: 'Invalid email or password' });
    }

    const token = fastify.jwt.sign(
      { id: user.id, email: user.email },
      { expiresIn: '7d' }
    );

    return { token };
  });

  // GET CURRENT USER
  fastify.get('/me', {
    onRequest: [fastify.authenticate],
    schema: {
      response: { 200: userResponseSchema }
    }
  }, async (request, reply) => {
    const user = await fastify.prisma.user.findUnique({
      where: { id: request.user.id }
    });

    if (!user) {
      return reply.code(404).send({ error: 'User not found' });
    }

    return user;
  });
}

export default authRoutes;