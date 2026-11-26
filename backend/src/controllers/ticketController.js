const prisma = require('../config/db');
const { createTicketSchema, updateTicketSchema, commentSchema } = require('../validators/schemas');
const { ticketEvents, EVENTS } = require('../events/ticketEvents');

exports.createTicket = async (req, res, next) => {
  try {
    const data = createTicketSchema.parse(req.body);

    const ticket = await prisma.ticket.create({
      data: {
        ...data,
        userId: req.user.id,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    ticketEvents.emit(EVENTS.TICKET_CREATED, { ticket, actorId: req.user.id });

    res.status(201).json({ success: true, ticket });
  } catch (err) {
    next(err);
  }
};

exports.getTickets = async (req, res, next) => {
  try {
    const { status, priority, search, page = 1, limit = 10 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const where = {};

    if (req.user.role === 'USER') {
      where.userId = req.user.id;
    }

    if (status && status !== 'ALL') where.status = status;
    if (priority && priority !== 'ALL') where.priority = priority;
    if (search) {
      where.OR = [
        { title: { contains: search} },
        { description: { contains: search} },
      ];
    }

    const [tickets, total] = await Promise.all([
      prisma.ticket.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, name: true, email: true } },
          _count: { select: { comments: true } },
        },
      }),
      prisma.ticket.count({ where }),
    ]);

    res.json({
      success: true,
      tickets,
      pagination: {
        total,
        page: Number(page),
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getTicketStats = async (req, res, next) => {
  try {
    const where = req.user.role === 'USER' ? { userId: req.user.id } : {};

    const [total, open, inProgress, resolved, closed, urgent] = await Promise.all([
      prisma.ticket.count({ where }),
      prisma.ticket.count({ where: { ...where, status: 'OPEN' } }),
      prisma.ticket.count({ where: { ...where, status: 'IN_PROGRESS' } }),
      prisma.ticket.count({ where: { ...where, status: 'RESOLVED' } }),
      prisma.ticket.count({ where: { ...where, status: 'CLOSED' } }),
      prisma.ticket.count({ where: { ...where, priority: 'URGENT', status: { not: 'RESOLVED' } } }),
    ]);

    res.json({
      success: true,
      stats: { total, open, inProgress, resolved, closed, urgent },
    });
  } catch (err) {
    next(err);
  }
};

exports.getTicketById = async (req, res, next) => {
  try {
    const ticket = await prisma.ticket.findUnique({
      where: { id: req.params.id },
      include: {
        user: { select: { id: true, name: true, email: true } },
        comments: {
          orderBy: { createdAt: 'asc' },
          include: { user: { select: { id: true, name: true, role: true } } },
        },
        activityLogs: {
          orderBy: { createdAt: 'desc' },
          include: { actor: { select: { id: true, name: true, role: true } } },
        },
      },
    });

    if (!ticket) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }

    if (req.user.role === 'USER' && ticket.userId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    res.json({ success: true, ticket });
  } catch (err) {
    next(err);
  }
};

exports.updateTicket = async (req, res, next) => {
  try {
    const data = updateTicketSchema.parse(req.body);

    const existing = await prisma.ticket.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }

    if (req.user.role === 'USER') {
      if (existing.userId !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Access denied' });
      }
      if (existing.status !== 'OPEN') {
        return res.status(400).json({
          success: false,
          message: 'Tickets can only be edited while in OPEN status',
        });
      }
      delete data.status;
      delete data.priority;
    }

    const updated = await prisma.ticket.update({
      where: { id: req.params.id },
      data,
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (data.status && data.status !== existing.status) {
      if (data.status === 'RESOLVED') {
        ticketEvents.emit(EVENTS.TICKET_RESOLVED, { ticket: updated, actorId: req.user.id });
      } else {
        ticketEvents.emit(EVENTS.STATUS_CHANGED, {
          ticket: updated,
          oldStatus: existing.status,
          newStatus: data.status,
          actorId: req.user.id,
        });
      }
    } else {
      ticketEvents.emit(EVENTS.TICKET_UPDATED, { ticket: updated, actorId: req.user.id });
    }

    res.json({ success: true, ticket: updated });
  } catch (err) {
    next(err);
  }
};

exports.deleteTicket = async (req, res, next) => {
  try {
    const existing = await prisma.ticket.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }

    if (req.user.role === 'USER') {
      if (existing.userId !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Access denied' });
      }
      if (existing.status !== 'OPEN') {
        return res.status(400).json({
          success: false,
          message: 'Only OPEN tickets can be deleted by users',
        });
      }
    }

    await prisma.ticket.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Ticket deleted successfully' });
  } catch (err) {
    next(err);
  }
};

exports.addComment = async (req, res, next) => {
  try {
    const data = commentSchema.parse(req.body);

    const ticket = await prisma.ticket.findUnique({ where: { id: req.params.id } });
    if (!ticket) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }

    if (req.user.role === 'USER' && ticket.userId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const comment = await prisma.comment.create({
      data: {
        content: data.content,
        ticketId: ticket.id,
        userId: req.user.id,
      },
      include: {
        user: { select: { id: true, name: true, role: true } },
      },
    });

    ticketEvents.emit(EVENTS.COMMENT_ADDED, {
      ticket,
      comment,
      actor: req.user,
    });

    res.status(201).json({ success: true, comment });
  } catch (err) {
    next(err);
  }
};