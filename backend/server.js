const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// --- Database & Models ---
const connectDB = require('./db');
const User = require('./models/User');
const Profile = require('./models/Profile');
const Product = require('./models/Product');
const Post = require('./models/Post');
const Task = require('./models/Task');
const Like = require('./models/Like');
const Comment = require('./models/Comment');
const Booking = require('./models/Booking');
const Follow = require('./models/Follow');
const Notification = require('./models/Notification');

// --- Middleware ---
const auth = require('./middleware/auth');

const app = express();
const port = 5000;
const JWT_SECRET = 'your_super_secret_key_12345';

// --- App Configuration ---
app.use(cors({ origin: 'http://localhost:3000' }));
app.use(bodyParser.json());
connectDB();

// --- AUTHENTICATION ROUTES ---

// @route   POST api/register
app.post('/api/register', async (req, res) => {
  const { username, password } = req.body;
  try {
    let user = await User.findOne({ username });
    if (user) return res.status(400).json({ msg: 'User already exists' });
    user = new User({ username, password });
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);
    await user.save();
    res.status(201).json({ msg: 'User registered successfully' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   POST api/login
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const user = await User.findOne({ username });
    if (!user) return res.status(400).json({ msg: 'Invalid credentials' });
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ msg: 'Invalid credentials' });
    const payload = { user: { id: user.id } };
    jwt.sign(payload, JWT_SECRET, { expiresIn: '24h' }, (err, token) => {
      if (err) throw err;
      res.json({ token });
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// --- PROFILE ROUTES ---

// @route   GET api/profile
app.get('/api/profile', auth, async (req, res) => {
  try {
    const profile = await Profile.findOne({ user: req.user.id });
    if (!profile) return res.status(404).json({ msg: 'Profile not found' });
    res.json(profile);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   POST api/profile
app.post('/api/profile', auth, async (req, res) => {
  const { fullName, bio, location } = req.body;
  const profileFields = { user: req.user.id, fullName, bio, location };
  try {
    let profile = await Profile.findOneAndUpdate(
      { user: req.user.id },
      { $set: profileFields },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    res.json(profile);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// --- PRODUCT ROUTES ---
app.post('/api/products', auth, async (req, res) => {
  try {
    const newProduct = new Product({ ...req.body, user: req.user.id });
    const product = await newProduct.save();
    res.json(product);
  } catch (err) { res.status(500).send('Server Error'); }
});
app.get('/api/products', auth, async (req, res) => {
  try {
    const products = await Product.find({ user: req.user.id }).sort({ createdAt: -1 });
    res.json(products);
  } catch (err) { res.status(500).send('Server Error'); }
});
app.delete('/api/products/:id', auth, async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);
        if (!product || product.user.toString() !== req.user.id) return res.status(401).json({ msg: 'Not authorized' });
        await product.deleteOne();
        res.json({ msg: 'Product removed' });
    } catch (err) { res.status(500).send('Server Error'); }
});

// --- POST ROUTES ---
app.post('/api/posts', auth, async (req, res) => {
  try {
    const newPost = new Post({ ...req.body, user: req.user.id });
    const post = await newPost.save();
    res.json(post);
  } catch (err) { res.status(500).send('Server Error'); }
});
app.get('/api/posts', auth, async (req, res) => {
  try {
    const posts = await Post.find({ user: req.user.id }).sort({ createdAt: -1 });
    res.json(posts);
  } catch (err) { res.status(500).send('Server Error'); }
});
app.delete('/api/posts/:id', auth, async (req, res) => {
    try {
        const post = await Post.findById(req.params.id);
        if (!post || post.user.toString() !== req.user.id) return res.status(401).json({ msg: 'Not authorized' });
        await post.deleteOne();
        res.json({ msg: 'Post removed' });
    } catch (err) { res.status(500).send('Server Error'); }
});

// --- TASK ROUTES ---
app.post('/api/tasks', auth, async (req, res) => {
  try {
    const newTask = new Task({ ...req.body, user: req.user.id });
    const task = await newTask.save();
    res.json(task);
  } catch (err) { res.status(500).send('Server Error'); }
});
app.get('/api/tasks', auth, async (req, res) => {
  try {
    const tasks = await Task.find({ user: req.user.id }).sort({ createdAt: -1 });
    res.json(tasks);
  } catch (err) { res.status(500).send('Server Error'); }
});
app.put('/api/tasks/:id', auth, async (req, res) => {
    try {
        let task = await Task.findById(req.params.id);
        if (!task || task.user.toString() !== req.user.id) return res.status(401).json({ msg: 'Not authorized' });
        task = await Task.findByIdAndUpdate(req.params.id, { $set: { status: req.body.status } }, { new: true });
        res.json(task);
    } catch (err) { res.status(500).send('Server Error'); }
});
app.delete('/api/tasks/:id', auth, async (req, res) => {
    try {
        const task = await Task.findById(req.params.id);
        if (!task || task.user.toString() !== req.user.id) return res.status(401).json({ msg: 'Not authorized' });
        await task.deleteOne();
        res.json({ msg: 'Task removed' });
    } catch (err) { res.status(500).send('Server Error'); }
});

// --- HELPER FUNCTIONS ---

// Check if user A follows user B
const checkFollowRelationship = async (followerId, followingId) => {
  const follow = await Follow.findOne({ follower: followerId, following: followingId });
  return !!follow;
};

// Create notification
const createNotification = async (recipientId, senderId, type, targetType, targetId, message) => {
  try {
    const notification = new Notification({
      recipient: recipientId,
      sender: senderId,
      type,
      targetType,
      targetId,
      message
    });
    await notification.save();
    return notification;
  } catch (err) {
    console.error('Error creating notification:', err);
  }
};

// --- INTERACTION ROUTES ---

// @route   POST api/like
app.post('/api/like', auth, async (req, res) => {
  try {
    const { targetType, targetId } = req.body;
    
    // Get the target item to find its owner
    let targetItem, targetOwner;
    if (targetType === 'Post') {
      targetItem = await Post.findById(targetId).populate('user', 'username');
      targetOwner = targetItem?.user?._id;
    } else if (targetType === 'Product') {
      targetItem = await Product.findById(targetId).populate('user', 'username');
      targetOwner = targetItem?.user?._id;
    }
    
    if (!targetItem) {
      return res.status(404).json({ msg: 'Item not found' });
    }
    
    // Check if user follows the target owner (only allow likes from followers)
    // Exception: Users can always like their own content
    if (targetOwner && targetOwner.toString() !== req.user.id) {
      const isFollowing = await checkFollowRelationship(req.user.id, targetOwner);
      if (!isFollowing) {
        return res.status(403).json({ msg: 'You can only like content from users you follow' });
      }
    }
    
    // Check if already liked
    const existingLike = await Like.findOne({ 
      user: req.user.id, 
      targetType, 
      targetId 
    });
    
    if (existingLike) {
      return res.status(400).json({ msg: 'Already liked' });
    }
    
    // Create like
    const like = new Like({ user: req.user.id, targetType, targetId });
    await like.save();
    
    // Update likes count
    if (targetType === 'Post') {
      await Post.findByIdAndUpdate(targetId, { $inc: { likesCount: 1 } });
    } else if (targetType === 'Product') {
      await Product.findByIdAndUpdate(targetId, { $inc: { likesCount: 1 } });
    }
    
    // Create notification for the owner (if not liking own content)
    if (targetOwner && targetOwner.toString() !== req.user.id) {
      const sender = await User.findById(req.user.id);
      const message = `${sender.username} liked your ${targetType.toLowerCase()}`;
      await createNotification(
        targetOwner, 
        req.user.id, 
        'like', 
        targetType, 
        targetId, 
        message
      );
    }
    
    res.json({ msg: 'Liked successfully' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   DELETE api/like/:targetType/:targetId
app.delete('/api/like/:targetType/:targetId', auth, async (req, res) => {
  try {
    const { targetType, targetId } = req.params;
    
    const like = await Like.findOneAndDelete({ 
      user: req.user.id, 
      targetType, 
      targetId 
    });
    
    if (!like) {
      return res.status(404).json({ msg: 'Like not found' });
    }
    
    // Update likes count
    if (targetType === 'Post') {
      await Post.findByIdAndUpdate(targetId, { $inc: { likesCount: -1 } });
    } else if (targetType === 'Product') {
      await Product.findByIdAndUpdate(targetId, { $inc: { likesCount: -1 } });
    }
    
    res.json({ msg: 'Unliked successfully' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET api/like/:targetType/:targetId
app.get('/api/like/:targetType/:targetId', auth, async (req, res) => {
  try {
    const { targetType, targetId } = req.params;
    const like = await Like.findOne({ 
      user: req.user.id, 
      targetType, 
      targetId 
    });
    res.json({ isLiked: !!like });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   POST api/comment
app.post('/api/comment', auth, async (req, res) => {
  try {
    const { targetType, targetId, content } = req.body;
    
    // Get the target item to find its owner
    let targetItem, targetOwner;
    if (targetType === 'Post') {
      targetItem = await Post.findById(targetId).populate('user', 'username');
      targetOwner = targetItem?.user?._id;
    } else if (targetType === 'Product') {
      targetItem = await Product.findById(targetId).populate('user', 'username');
      targetOwner = targetItem?.user?._id;
    }
    
    if (!targetItem) {
      return res.status(404).json({ msg: 'Item not found' });
    }
    
    // Check if user follows the target owner (only allow comments from followers)
    // Exception: Users can always comment on their own content
    if (targetOwner && targetOwner.toString() !== req.user.id) {
      const isFollowing = await checkFollowRelationship(req.user.id, targetOwner);
      if (!isFollowing) {
        return res.status(403).json({ msg: 'You can only comment on content from users you follow' });
      }
    }
    
    const comment = new Comment({ 
      user: req.user.id, 
      targetType, 
      targetId, 
      content 
    });
    await comment.save();
    
    // Update comments count
    if (targetType === 'Post') {
      await Post.findByIdAndUpdate(targetId, { $inc: { commentsCount: 1 } });
    }
    
    // Create notification for the owner (if not commenting on own content)
    if (targetOwner && targetOwner.toString() !== req.user.id) {
      const sender = await User.findById(req.user.id);
      const message = `${sender.username} commented on your ${targetType.toLowerCase()}`;
      await createNotification(
        targetOwner, 
        req.user.id, 
        'comment', 
        targetType, 
        targetId, 
        message
      );
    }
    
    // Populate user info for response
    await comment.populate('user', 'username');
    
    res.json(comment);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET api/comment/:targetType/:targetId
app.get('/api/comment/:targetType/:targetId', auth, async (req, res) => {
  try {
    const { targetType, targetId } = req.params;
    const comments = await Comment.find({ targetType, targetId })
      .populate('user', 'username')
      .sort({ createdAt: -1 });
    res.json(comments);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   POST api/booking
app.post('/api/booking', auth, async (req, res) => {
  try {
    const { productId, quantity, notes } = req.body;
    
    // Check if product exists and is available
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ msg: 'Product not found' });
    }
    
    if (!product.isAvailable || product.inventory < quantity) {
      return res.status(400).json({ msg: 'Product not available or insufficient inventory' });
    }
    
    const booking = new Booking({ 
      user: req.user.id, 
      product: productId, 
      quantity, 
      notes 
    });
    await booking.save();
    
    // Update bookings count
    await Product.findByIdAndUpdate(productId, { $inc: { bookingsCount: 1 } });
    
    // Populate product info for response
    await booking.populate('product', 'name price');
    
    res.json(booking);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET api/booking
app.get('/api/booking', auth, async (req, res) => {
  try {
    const bookings = await Booking.find({ user: req.user.id })
      .populate('product', 'name price')
      .sort({ bookingDate: -1 });
    res.json(bookings);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   POST api/follow/:userId
app.post('/api/follow/:userId', auth, async (req, res) => {
  try {
    const { userId } = req.params;
    
    if (userId === req.user.id) {
      return res.status(400).json({ msg: 'Cannot follow yourself' });
    }
    
    // Check if user exists
    const userToFollow = await User.findById(userId);
    if (!userToFollow) {
      return res.status(404).json({ msg: 'User not found' });
    }
    
    // Check if already following
    const existingFollow = await Follow.findOne({ 
      follower: req.user.id, 
      following: userId 
    });
    
    if (existingFollow) {
      return res.status(400).json({ msg: 'Already following this user' });
    }
    
    const follow = new Follow({ follower: req.user.id, following: userId });
    await follow.save();
    
    // Create notification for the user being followed
    const sender = await User.findById(req.user.id);
    const message = `${sender.username} started following you`;
    await createNotification(
      userId, 
      req.user.id, 
      'follow', 
      'User', 
      userId, 
      message
    );
    
    res.json({ msg: 'Followed successfully' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   DELETE api/follow/:userId
app.delete('/api/follow/:userId', auth, async (req, res) => {
  try {
    const { userId } = req.params;
    
    const follow = await Follow.findOneAndDelete({ 
      follower: req.user.id, 
      following: userId 
    });
    
    if (!follow) {
      return res.status(404).json({ msg: 'Follow relationship not found' });
    }
    
    res.json({ msg: 'Unfollowed successfully' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET api/users
app.get('/api/users', auth, async (req, res) => {
  try {
    const users = await User.find({ _id: { $ne: req.user.id } })
      .select('username createdAt')
      .sort({ createdAt: -1 });
    
    // Get follow relationships for current user
    const following = await Follow.find({ follower: req.user.id }).select('following');
    const followingIds = following.map(f => f.following.toString());
    
    // Add follow status to each user
    const usersWithFollowStatus = users.map(user => ({
      ...user.toObject(),
      isFollowing: followingIds.includes(user._id.toString())
    }));
    
    res.json(usersWithFollowStatus);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET api/users/following
app.get('/api/users/following', auth, async (req, res) => {
  try {
    const following = await Follow.find({ follower: req.user.id })
      .populate('following', 'username createdAt')
      .sort({ createdAt: -1 });
    
    const followingUsers = following.map(f => ({
      ...f.following.toObject(),
      followedAt: f.createdAt
    }));
    
    res.json(followingUsers);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET api/users/followers
app.get('/api/users/followers', auth, async (req, res) => {
  try {
    const followers = await Follow.find({ following: req.user.id })
      .populate('follower', 'username createdAt')
      .sort({ createdAt: -1 });
    
    const followerUsers = followers.map(f => ({
      ...f.follower.toObject(),
      followedAt: f.createdAt
    }));
    
    res.json(followerUsers);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET api/users/stats
app.get('/api/users/stats', auth, async (req, res) => {
  try {
    const followingCount = await Follow.countDocuments({ follower: req.user.id });
    const followersCount = await Follow.countDocuments({ following: req.user.id });
    
    res.json({
      following: followingCount,
      followers: followersCount
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET api/posts/public
app.get('/api/posts/public', auth, async (req, res) => {
  try {
    const posts = await Post.find({ isPublic: true })
      .populate('user', 'username')
      .sort({ createdAt: -1 });
    res.json(posts);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET api/products/public
app.get('/api/products/public', auth, async (req, res) => {
  try {
    const products = await Product.find({ isAvailable: true })
      .populate('user', 'username')
      .sort({ createdAt: -1 });
    res.json(products);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// --- NOTIFICATION ROUTES ---

// @route   GET api/notifications
app.get('/api/notifications', auth, async (req, res) => {
  try {
    const notifications = await Notification.find({ recipient: req.user.id })
      .populate('sender', 'username')
      .sort({ createdAt: -1 })
      .limit(50); // Limit to last 50 notifications
    
    res.json(notifications);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   PUT api/notifications/:id/read
app.put('/api/notifications/:id/read', auth, async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user.id },
      { isRead: true },
      { new: true }
    );
    
    if (!notification) {
      return res.status(404).json({ msg: 'Notification not found' });
    }
    
    res.json(notification);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   PUT api/notifications/read-all
app.put('/api/notifications/read-all', auth, async (req, res) => {
  try {
    await Notification.updateMany(
      { recipient: req.user.id, isRead: false },
      { isRead: true }
    );
    
    res.json({ msg: 'All notifications marked as read' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET api/notifications/unread-count
app.get('/api/notifications/unread-count', auth, async (req, res) => {
  try {
    const count = await Notification.countDocuments({ 
      recipient: req.user.id, 
      isRead: false 
    });
    
    res.json({ count });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET api/posts/following
app.get('/api/posts/following', auth, async (req, res) => {
  try {
    // Get users that the current user follows
    const following = await Follow.find({ follower: req.user.id }).select('following');
    const followingIds = following.map(f => f.following);
    
    // Get posts from followed users
    const posts = await Post.find({ 
      user: { $in: followingIds },
      isPublic: true 
    })
      .populate('user', 'username')
      .sort({ createdAt: -1 });
    
    res.json(posts);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET api/products/following
app.get('/api/products/following', auth, async (req, res) => {
  try {
    // Get users that the current user follows
    const following = await Follow.find({ follower: req.user.id }).select('following');
    const followingIds = following.map(f => f.following);
    
    // Get products from followed users
    const products = await Product.find({ 
      user: { $in: followingIds },
      isAvailable: true 
    })
      .populate('user', 'username')
      .sort({ createdAt: -1 });
    
    res.json(products);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// --- HEALTH CHECK ---
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running' });
});

// --- Start Server ---
app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
