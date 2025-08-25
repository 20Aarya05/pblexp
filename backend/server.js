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
    jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' }, (err, token) => {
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

// --- Start Server ---
app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
