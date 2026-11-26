const express = require('express');
const router = express.Router();
const {
  createTicket,
  getTickets,
  getTicketStats,
  getTicketById,
  updateTicket,
  deleteTicket,
  addComment,
} = require('../controllers/ticketController');
const { authenticate } = require('../middlewares/auth');

router.use(authenticate);

router.get('/stats', getTicketStats);
router.route('/').get(getTickets).post(createTicket);
router.route('/:id').get(getTicketById).patch(updateTicket).delete(deleteTicket);
router.post('/:id/comments', addComment);

module.exports = router;