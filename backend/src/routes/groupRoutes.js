import express from 'express';
import {
  getMyGroups,
  discoverGroups,
  createGroup,
  getGroup,
  requestToJoin,
  cancelJoinRequest,
  getJoinRequests,
  approveJoinRequest,
  rejectJoinRequest,
  leaveGroup,
  deleteGroup,
  getMessages,
  sendMessage,
  deleteMessage,
} from '../controllers/groupController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/', getMyGroups);
router.get('/discover', discoverGroups);
router.post('/', createGroup);
router.get('/:id', getGroup);
router.delete('/:id', deleteGroup);
router.post('/:id/join', requestToJoin);
router.delete('/:id/join', cancelJoinRequest);
router.get('/:id/requests', getJoinRequests);
router.post('/:id/requests/:userId/approve', approveJoinRequest);
router.post('/:id/requests/:userId/reject', rejectJoinRequest);
router.post('/:id/leave', leaveGroup);
router.get('/:id/messages', getMessages);
router.post('/:id/messages', sendMessage);
router.delete('/:id/messages/:messageId', deleteMessage);

export default router;
