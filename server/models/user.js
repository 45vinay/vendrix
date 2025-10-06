const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Define cart schema
const cartItemSchema = mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },
  quantity: {
    type: Number,
    required: true,
    min: 1,
  },
});

const userSchema = mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
    },
    password: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: ['user', 'admin', 'vendor'],
      default: 'user',
    },
    cart: [cartItemSchema],
  },
  {
    timestamps: true,
  }
);

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) {
    return next();
  }
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (err) {
    return next(err);
  }
});

// Match entered password
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Generate JWT
userSchema.methods.generateAuthToken = function () {
  return jwt.sign(
    { id: this._id, email: this.email, role: this.role },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
};

// Add product to cart
userSchema.methods.addToCart = async function (productId, quantity) {
  const existingIndex = this.cart.findIndex(
    (item) => item.productId.toString() === productId.toString()
  );

  if (existingIndex >= 0) {
    this.cart[existingIndex].quantity += quantity;
  } else {
    this.cart.push({ productId, quantity });
  }

  await this.save();
};

// Remove product from cart
userSchema.methods.removeFromCart = async function (productId) {
  this.cart = this.cart.filter(
    (item) => item.productId.toString() !== productId.toString()
  );
  await this.save();
};

const User = mongoose.model('User', userSchema);
module.exports = User;