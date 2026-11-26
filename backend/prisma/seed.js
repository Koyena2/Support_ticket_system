const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  const adminPassword = await bcrypt.hash('Admin@123', 10);
  const userPassword = await bcrypt.hash('User@123', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@helpdesk.com' },
    update: {},
    create: {
      name: 'Support Admin',
      email: 'admin@helpdesk.com',
      password: adminPassword,
      role: 'ADMIN',
    },
  });

  const user = await prisma.user.upsert({
    where: { email: 'user@helpdesk.com' },
    update: {},
    create: {
      name: 'Aarav Sharma',
      email: 'user@helpdesk.com',
      password: userPassword,
      role: 'USER',
    },
  });

  const existingTickets = await prisma.ticket.count();
  if (existingTickets === 0) {
    const t1 = await prisma.ticket.create({
      data: {
        title: 'Unable to export monthly invoice PDF',
        description: 'Clicking the export button on the Billing page returns a 500 timeout error.',
        category: 'Billing',
        priority: 'HIGH',
        status: 'IN_PROGRESS',
        userId: user.id,
        comments: {
          create: [
            {
              content: 'We are investigating the PDF worker queue and will update you shortly.',
              userId: admin.id,
            },
          ],
        },
        activityLogs: {
          create: [
            {
              action: 'TICKET_CREATED',
              details: 'Ticket created with HIGH priority.',
              actorId: user.id,
            },
            {
              action: 'STATUS_CHANGED',
              details: 'Status updated from OPEN to IN_PROGRESS.',
              actorId: admin.id,
            },
          ],
        },
      },
    });

    await prisma.ticket.create({
      data: {
        title: 'Two-factor authentication SMS delayed',
        description: 'OTP codes take more than 5 minutes to arrive during peak hours.',
        category: 'Account',
        priority: 'URGENT',
        status: 'OPEN',
        userId: user.id,
        activityLogs: {
          create: [
            {
              action: 'TICKET_CREATED',
              details: 'Ticket created with URGENT priority.',
              actorId: user.id,
            },
          ],
        },
      },
    });

    await prisma.ticket.create({
      data: {
        title: 'Dark mode contrast issue on settings modal',
        description: 'Input labels are hard to read when system theme is set to dark.',
        category: 'Technical',
        priority: 'LOW',
        status: 'RESOLVED',
        userId: user.id,
        activityLogs: {
          create: [
            {
              action: 'TICKET_CREATED',
              details: 'Ticket created with LOW priority.',
              actorId: user.id,
            },
            {
              action: 'TICKET_RESOLVED',
              details: 'Ticket marked as RESOLVED.',
              actorId: admin.id,
            },
          ],
        },
      },
    });

    await prisma.notification.create({
      data: {
        userId: user.id,
        message: `Support Admin replied to "${t1.title}"`,
      },
    });
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });