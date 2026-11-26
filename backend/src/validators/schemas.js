const { z } = require('zod');

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: z.enum(['USER', 'ADMIN']).optional(),
});

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

const createTicketSchema = z.object({
  title: z.string().min(4, 'Title must be at least 4 characters').max(150),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  category: z.enum(['Technical', 'Billing', 'Account', 'General']),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
});

const updateTicketSchema = z.object({
  title: z.string().min(4).max(150).optional(),
  description: z.string().min(10).optional(),
  category: z.enum(['Technical', 'Billing', 'Account', 'General']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']).optional(),
});

const commentSchema = z.object({
  content: z.string().min(1, 'Comment cannot be empty').max(1000),
});

module.exports = {
  registerSchema,
  loginSchema,
  createTicketSchema,
  updateTicketSchema,
  commentSchema,
};