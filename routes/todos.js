const todoSchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    userId: { type: 'string' },
    title: { type: 'string' },
    description: { type: 'string' },
    isCompleted: { type: 'boolean' },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' }
  }
};

async function todoRoutes(fastify) {

  fastify.addHook('onRequest', fastify.authenticate);

  // CREATE TODO
  fastify.post('/', {
    schema: {
      body: {
        type: 'object',
        required: ['title'],
        properties: {
          title: { type: 'string', minLength: 1, maxLength: 100 },
          description: { type: 'string', maxLength: 500 }
        },
        additionalProperties: false
      },
      response: { 201: todoSchema }
    }
  }, async (request, reply) => {
    const newTodo = await fastify.prisma.todo.create({
      data: {
        userId: request.user.id,
        title: request.body.title,
        description: request.body.description
      }
    });

    return reply.code(201).send(newTodo);
  });

  // GET ALL TODOS
  fastify.get('/', {
    schema: {
      response: { 200: { type: 'array', items: todoSchema } }
    }
  }, async (request) => {
    return fastify.prisma.todo.findMany({
      where: { userId: request.user.id },
      orderBy: { createdAt: 'desc' }
    });
  });

  // GET SINGLE TODO
  fastify.get('/:id', {
    schema: {
      response: { 200: todoSchema }
    }
  }, async (request, reply) => {
    const todo = await fastify.prisma.todo.findUnique({
      where: { id: request.params.id }
    });

    if (!todo) {
      return reply.code(404).send({ error: 'Todo not found' });
    }
    if (todo.userId !== request.user.id) {
      return reply.code(403).send({ error: 'Forbidden' });
    }

    return todo;
  });

  // UPDATE TODO
  fastify.patch('/:id', {
    schema: {
      body: {
        type: 'object',
        properties: {
          title: { type: 'string', minLength: 1, maxLength: 100 },
          description: { type: 'string', maxLength: 500 },
          isCompleted: { type: 'boolean' }
        },
        additionalProperties: false
      },
      response: { 200: todoSchema }
    }
  }, async (request, reply) => {
    const todo = await fastify.prisma.todo.findUnique({
      where: { id: request.params.id }
    });

    if (!todo) {
      return reply.code(404).send({ error: 'Todo not found' });
    }
    if (todo.userId !== request.user.id) {
      return reply.code(403).send({ error: 'Forbidden' });
    }

    return fastify.prisma.todo.update({
      where: { id: request.params.id },
      data: request.body
    });
  });

  // DELETE TODO
  fastify.delete('/:id', async (request, reply) => {
    const todo = await fastify.prisma.todo.findUnique({
      where: { id: request.params.id }
    });

    if (!todo) {
      return reply.code(404).send({ error: 'Todo not found' });
    }
    if (todo.userId !== request.user.id) {
      return reply.code(403).send({ error: 'Forbidden' });
    }

    await fastify.prisma.todo.delete({ where: { id: request.params.id } });

    return reply.code(204).send();
  });
}

export default todoRoutes;