const EventEmitter = require('events');
const prisma = require('../config/db');

class TicketEventBus extends EventEmitter {}
const ticketEvents = new TicketEventBus();

const EVENTS = {
  TICKET_CREATED: 'TICKET_CREATED',
  TICKET_UPDATED: 'TICKET_UPDATED',
  STATUS_CHANGED: 'STATUS_CHANGED',
  COMMENT_ADDED: 'COMMENT_ADDED',
  TICKET_RESOLVED: 'TICKET_RESOLVED',
};

ticketEvents.on(EVENTS.TICKET_CREATED, async ({ ticket, actorId }) => {
  try {
    await prisma.activityLog.create({
      data: {
        action: EVENTS.TICKET_CREATED,
        details: `Ticket "${ticket.title}" created (${ticket.priority} priority).`,
        ticketId: ticket.id,
        actorId,
      },
    });

    const admins = await prisma.user.findMany({ where: { role: 'ADMIN' } });
    if (admins.length > 0) {
      await prisma.notification.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          message: `New ${ticket.priority} ticket: "${ticket.title}"`,
        })),
      });
    }
  } catch (err) {
    console.error('[Event Error - TICKET_CREATED]:', err.message);
  }
});

ticketEvents.on(EVENTS.TICKET_UPDATED, async ({ ticket, actorId }) => {
  try {
    await prisma.activityLog.create({
      data: {
        action: EVENTS.TICKET_UPDATED,
        details: `Ticket details updated.`,
        ticketId: ticket.id,
        actorId,
      },
    });
  } catch (err) {
    console.error('[Event Error - TICKET_UPDATED]:', err.message);
  }
});

ticketEvents.on(EVENTS.STATUS_CHANGED, async ({ ticket, oldStatus, newStatus, actorId }) => {
  try {
    await prisma.activityLog.create({
      data: {
        action: EVENTS.STATUS_CHANGED,
        details: `Status changed from ${oldStatus} to ${newStatus}.`,
        ticketId: ticket.id,
        actorId,
      },
    });

    if (ticket.userId !== actorId) {
      await prisma.notification.create({
        data: {
          userId: ticket.userId,
          message: `Your ticket "${ticket.title}" status changed to ${newStatus}.`,
        },
      });
    }
  } catch (err) {
    console.error('[Event Error - STATUS_CHANGED]:', err.message);
  }
});

ticketEvents.on(EVENTS.TICKET_RESOLVED, async ({ ticket, actorId }) => {
  try {
    await prisma.activityLog.create({
      data: {
        action: EVENTS.TICKET_RESOLVED,
        details: `Ticket marked as RESOLVED.`,
        ticketId: ticket.id,
        actorId,
      },
    });

    if (ticket.userId !== actorId) {
      await prisma.notification.create({
        data: {
          userId: ticket.userId,
          message: `Resolved: Your ticket "${ticket.title}" has been marked as resolved.`,
        },
      });
    }
  } catch (err) {
    console.error('[Event Error - TICKET_RESOLVED]:', err.message);
  }
});

ticketEvents.on(EVENTS.COMMENT_ADDED, async ({ ticket, comment, actor }) => {
  try {
    await prisma.activityLog.create({
      data: {
        action: EVENTS.COMMENT_ADDED,
        details: `${actor.name} (${actor.role}) added a comment.`,
        ticketId: ticket.id,
        actorId: actor.id,
      },
    });

    if (actor.role === 'ADMIN' && ticket.userId !== actor.id) {
      await prisma.notification.create({
        data: {
          userId: ticket.userId,
          message: `Support replied to "${ticket.title}": "${comment.content.slice(0, 45)}..."`,
        },
      });
    } else if (actor.role === 'USER') {
      const admins = await prisma.user.findMany({ where: { role: 'ADMIN' } });
      if (admins.length > 0) {
        await prisma.notification.createMany({
          data: admins.map((admin) => ({
            userId: admin.id,
            message: `${actor.name} commented on "${ticket.title}"`,
          })),
        });
      }
    }
  } catch (err) {
    console.error('[Event Error - COMMENT_ADDED]:', err.message);
  }
});

module.exports = { ticketEvents, EVENTS };