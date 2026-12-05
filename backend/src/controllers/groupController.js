import mongoose from 'mongoose';
import Group from '../models/Group.js';
import GroupMessage from '../models/GroupMessage.js';
import Notification from '../models/Notification.js';

const MEMBER_FIELDS = 'fullName farmName location avatarUrl';
const MESSAGE_TYPES = ['message', 'idea', 'goal'];

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);
const isMember = (group, userId) => group.members.some((m) => (m._id || m).equals(userId));

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const creatorIdOf = (group) => group.createdBy?._id || group.createdBy;
const isCreator = (group, userId) => Boolean(creatorIdOf(group)?.equals(userId));

// Only the creator may see who has asked to join. Everyone else sees counts and their own status.
const toListItem = (group, userId) => {
  const { joinRequests = [], ...rest } = group;
  const item = {
    ...rest,
    memberCount: group.members.length,
    hasRequested: joinRequests.some((r) => r.user.equals(userId)),
  };
  if (isCreator(group, userId)) item.pendingRequestCount = joinRequests.length;
  return item;
};

const notify = (userId, title, message) =>
  Notification.create({ userId, title, message, type: 'general', priority: 'medium' })
    .catch((err) => console.error('Group notification failed:', err.message));

// Groups the current user belongs to, most recently active first
export const getMyGroups = async (req, res) => {
  try {
    const groups = await Group.find({ members: req.user._id })
      .sort({ lastMessageAt: -1 })
      .populate('createdBy', 'fullName')
      .lean();

    res.json(groups.map((g) => toListItem(g, req.user._id)));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Groups the current user has not joined yet, optionally filtered by name
export const discoverGroups = async (req, res) => {
  try {
    const filter = { members: { $ne: req.user._id } };
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    if (search) {
      filter.name = { $regex: escapeRegex(search.slice(0, 60)), $options: 'i' };
    }

    const groups = await Group.find(filter)
      .sort({ lastMessageAt: -1 })
      .limit(50)
      .populate('createdBy', 'fullName')
      .lean();

    // Member IDs are not exposed to non-members
    res.json(groups.map((g) => {
      const { members, ...item } = toListItem(g, req.user._id);
      return item;
    }));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createGroup = async (req, res) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';

    if (name.length < 3 || name.length > 60) {
      return res.status(400).json({ message: 'Group name must be 3 to 60 characters' });
    }
    if (description.length > 500) {
      return res.status(400).json({ message: 'Description must be 500 characters or fewer' });
    }

    const group = await Group.create({
      name,
      description,
      createdBy: req.user._id,
      members: [req.user._id],
    });

    res.status(201).json({ ...group.toObject(), memberCount: 1 });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Group details with member list; members only
export const getGroup = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ message: 'Group not found' });
    }

    const group = await Group.findById(req.params.id)
      .populate('members', MEMBER_FIELDS)
      .populate('createdBy', 'fullName')
      .lean();

    if (!group) {
      return res.status(404).json({ message: 'Group not found' });
    }
    if (!isMember(group, req.user._id)) {
      return res.status(403).json({ message: 'Join this group to view it' });
    }

    res.json(toListItem(group, req.user._id));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// A farmer asks to join. The creator must approve before they become a member.
export const requestToJoin = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ message: 'Group not found' });
    }

    // Only adds the request if the user is neither a member nor already pending
    const group = await Group.findOneAndUpdate(
      {
        _id: req.params.id,
        members: { $ne: req.user._id },
        'joinRequests.user': { $ne: req.user._id },
      },
      { $push: { joinRequests: { user: req.user._id } } },
      { new: true }
    );

    if (!group) {
      const existing = await Group.findById(req.params.id).select('members joinRequests');
      if (!existing) return res.status(404).json({ message: 'Group not found' });
      if (isMember(existing, req.user._id)) {
        return res.status(400).json({ message: 'You are already a member of this group' });
      }
      return res.status(400).json({ message: 'Your request is already pending' });
    }

    notify(
      group.createdBy,
      'New join request',
      `${req.user.fullName || req.user.email} wants to join your group "${group.name}". Open Farmer Groups to approve or decline.`
    );

    res.json({ message: 'Join request sent', groupId: group._id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const cancelJoinRequest = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ message: 'Group not found' });
    }

    const group = await Group.findOneAndUpdate(
      { _id: req.params.id, 'joinRequests.user': req.user._id },
      { $pull: { joinRequests: { user: req.user._id } } }
    );

    if (!group) {
      return res.status(404).json({ message: 'No pending request found' });
    }

    res.json({ message: 'Join request cancelled' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Pending requests for a group; creator only
export const getJoinRequests = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ message: 'Group not found' });
    }

    const group = await Group.findOne({ _id: req.params.id, createdBy: req.user._id })
      .select('joinRequests')
      .populate('joinRequests.user', MEMBER_FIELDS)
      .lean();

    if (!group) {
      return res.status(404).json({ message: 'Group not found or you are not its creator' });
    }

    // Skip requests from accounts that no longer exist
    res.json(group.joinRequests.filter((r) => r.user));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const approveJoinRequest = async (req, res) => {
  try {
    if (!isValidId(req.params.id) || !isValidId(req.params.userId)) {
      return res.status(404).json({ message: 'Request not found' });
    }

    const userId = new mongoose.Types.ObjectId(req.params.userId);
    const group = await Group.findOneAndUpdate(
      { _id: req.params.id, createdBy: req.user._id, 'joinRequests.user': userId },
      {
        $pull: { joinRequests: { user: userId } },
        $addToSet: { members: userId },
      },
      { new: true }
    );

    if (!group) {
      return res.status(404).json({ message: 'Request not found' });
    }

    notify(userId, 'Join request approved', `You are now a member of "${group.name}". Open Farmer Groups to start chatting.`);

    res.json({ message: 'Request approved', memberCount: group.members.length });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const rejectJoinRequest = async (req, res) => {
  try {
    if (!isValidId(req.params.id) || !isValidId(req.params.userId)) {
      return res.status(404).json({ message: 'Request not found' });
    }

    const userId = new mongoose.Types.ObjectId(req.params.userId);
    const group = await Group.findOneAndUpdate(
      { _id: req.params.id, createdBy: req.user._id, 'joinRequests.user': userId },
      { $pull: { joinRequests: { user: userId } } }
    );

    if (!group) {
      return res.status(404).json({ message: 'Request not found' });
    }

    notify(userId, 'Join request declined', `Your request to join "${group.name}" was declined.`);

    res.json({ message: 'Request declined' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Leaving removes membership. If the last member leaves, the group and its messages are removed.
// The creator cannot leave, because nobody else could approve requests; they delete the group instead.
export const leaveGroup = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ message: 'Group not found' });
    }

    const owned = await Group.exists({ _id: req.params.id, createdBy: req.user._id });
    if (owned) {
      return res.status(400).json({ message: 'As the creator you cannot leave. Delete the group instead.' });
    }

    const group = await Group.findOneAndUpdate(
      { _id: req.params.id, members: req.user._id },
      { $pull: { members: req.user._id } },
      { new: true }
    );

    if (!group) {
      return res.status(404).json({ message: 'You are not a member of this group' });
    }

    if (group.members.length === 0) {
      await GroupMessage.deleteMany({ groupId: group._id });
      await group.deleteOne();
    }

    res.json({ message: 'Left group' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Only the creator can delete a group
export const deleteGroup = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ message: 'Group not found' });
    }

    const group = await Group.findOneAndDelete({ _id: req.params.id, createdBy: req.user._id });
    if (!group) {
      return res.status(404).json({ message: 'Group not found or you are not its creator' });
    }

    await GroupMessage.deleteMany({ groupId: group._id });
    res.json({ message: 'Group deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Messages in chronological order.
// ?after=<ISO date> returns only newer messages (used for polling).
// Without it, the latest 100 messages are returned.
export const getMessages = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ message: 'Group not found' });
    }

    const group = await Group.findById(req.params.id).select('members');
    if (!group) {
      return res.status(404).json({ message: 'Group not found' });
    }
    if (!isMember(group, req.user._id)) {
      return res.status(403).json({ message: 'Join this group to read messages' });
    }

    const filter = { groupId: group._id };
    const after = req.query.after ? new Date(req.query.after) : null;

    if (after && !Number.isNaN(after.getTime())) {
      filter.createdAt = { $gt: after };
      const messages = await GroupMessage.find(filter)
        .sort({ createdAt: 1 })
        .limit(200)
        .populate('sender', 'fullName avatarUrl')
        .lean();
      return res.json(messages);
    }

    const latest = await GroupMessage.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('sender', 'fullName avatarUrl')
      .lean();

    res.json(latest.reverse());
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const sendMessage = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ message: 'Group not found' });
    }

    const content = typeof req.body.content === 'string' ? req.body.content.trim() : '';
    const type = MESSAGE_TYPES.includes(req.body.type) ? req.body.type : 'message';

    if (!content) {
      return res.status(400).json({ message: 'Message cannot be empty' });
    }
    if (content.length > 2000) {
      return res.status(400).json({ message: 'Message must be 2000 characters or fewer' });
    }

    const group = await Group.findById(req.params.id).select('members');
    if (!group) {
      return res.status(404).json({ message: 'Group not found' });
    }
    if (!isMember(group, req.user._id)) {
      return res.status(403).json({ message: 'Join this group to send messages' });
    }

    const message = await GroupMessage.create({
      groupId: group._id,
      sender: req.user._id,
      content,
      type,
    });

    await Group.updateOne({ _id: group._id }, { lastMessageAt: message.createdAt });
    await message.populate('sender', 'fullName avatarUrl');

    res.status(201).json(message);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Senders can delete their own messages
export const deleteMessage = async (req, res) => {
  try {
    if (!isValidId(req.params.id) || !isValidId(req.params.messageId)) {
      return res.status(404).json({ message: 'Message not found' });
    }

    const message = await GroupMessage.findOneAndDelete({
      _id: req.params.messageId,
      groupId: req.params.id,
      sender: req.user._id,
    });

    if (!message) {
      return res.status(404).json({ message: 'Message not found' });
    }

    res.json({ message: 'Message deleted successfully', id: message._id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
