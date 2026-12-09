import mongoose from "mongoose";
import User from "../models/User.js";
import Post from "../models/Post.js";
import Comment from "../models/Comment.js";

const resolvers = {
  Query: {
    users: async () => {
      return await User.find();
    },

    user: async (parent, args) => {
      if (!mongoose.isValidObjectId(args.id)) return null;
      return await User.findById(args.id);
    },

    posts: async () => {
      return await Post.find().sort({ createdAt: -1 });
    },

    post: async (parent, args) => {
      if (!mongoose.isValidObjectId(args.id)) return null;
      return await Post.findById(args.id);
    },

    // context.user sera rempli à l'étape 8 (JWT). Sans token : null.
    me: (parent, args, context) => {
      return context.user || null;
    },
  },

  Post: {
    author: async (parent) => {
      return await User.findById(parent.author);
    },
    comments: async (parent) => {
      return await Comment.find({ post: parent.id }).sort({ createdAt: 1 });
    },
    createdAt: (parent) => parent.createdAt.toISOString(),
  },

  Comment: {
    author: async (parent) => {
      return await User.findById(parent.author);
    },
    post: async (parent) => {
      return await Post.findById(parent.post);
    },
    createdAt: (parent) => parent.createdAt.toISOString(),
  },
};

export default resolvers;