import mongoose from "mongoose";
import bcrypt from "bcrypt";
import { GraphQLError } from "graphql";
import User from "../models/User.js";
import Post from "../models/Post.js";
import Comment from "../models/Comment.js";
import generateToken from "../utils/generateToken.js";

// Lance une erreur GraphQL avec un code explicite
const creerErreur = (message, code) => {
  return new GraphQLError(message, { extensions: { code } });
};

// Vérifie qu'un utilisateur est connecté, sinon refuse l'accès
const verifierConnexion = (context) => {
  if (!context.user) {
    throw creerErreur("Vous devez être connecté.", "UNAUTHENTICATED");
  }
};

// Cherche un article, vérifie qu'il existe et que l'utilisateur en est l'auteur
const trouverArticleDeLUtilisateur = async (id, context) => {
  if (!mongoose.isValidObjectId(id)) {
    throw creerErreur("Article introuvable.", "NOT_FOUND");
  }
  const post = await Post.findById(id);
  if (!post) {
    throw creerErreur("Article introuvable.", "NOT_FOUND");
  }
  if (post.author.toString() !== context.user.id) {
    throw creerErreur("Vous n'êtes pas l'auteur de cet article.", "FORBIDDEN");
  }
  return post;
};

const resolvers = {
  Query: {
    users: async () => {
      return await User.find();
    },

    user: async (parent, args) => {
      if (!mongoose.isValidObjectId(args.id)) return null;
      return await User.findById(args.id);
    },

    posts: async (parent, args) => {
      const { page, limit } = args;

      if (page < 1) {
        throw creerErreur("La page doit être supérieure ou égale à 1.", "BAD_USER_INPUT");
      }
      if (limit < 1 || limit > 50) {
        throw creerErreur("La limite doit être comprise entre 1 et 50.", "BAD_USER_INPUT");
      }

      return await Post.find()
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit);
    },

    post: async (parent, args) => {
      if (!mongoose.isValidObjectId(args.id)) return null;
      return await Post.findById(args.id);
    },

    me: (parent, args, context) => {
      return context.user || null;
    },
  },

  Mutation: {
    register: async (parent, args) => {
      const username = args.input.username.trim();
      const email = args.input.email.trim().toLowerCase();
      const password = args.input.password;

      if (password.length < 6) {
        throw creerErreur(
          "Le mot de passe doit contenir au moins 6 caractères.",
          "BAD_USER_INPUT"
        );
      }

      const existant = await User.findOne({ $or: [{ email }, { username }] });
      if (existant) {
        throw creerErreur(
          "Cet email ou ce nom d'utilisateur est déjà utilisé.",
          "BAD_USER_INPUT"
        );
      }

      const motDePasseHache = await bcrypt.hash(password, 10);
      const user = await User.create({
        username,
        email,
        password: motDePasseHache,
      });

      return { token: generateToken(user), user };
    },

    login: async (parent, args) => {
      const email = args.email.trim().toLowerCase();
      const user = await User.findOne({ email });

      // Même message dans les deux cas : on ne révèle pas si l'email existe
      const messageErreur = "Email ou mot de passe incorrect.";
      if (!user) {
        throw creerErreur(messageErreur, "UNAUTHENTICATED");
      }

      const motDePasseValide = await bcrypt.compare(args.password, user.password);
      if (!motDePasseValide) {
        throw creerErreur(messageErreur, "UNAUTHENTICATED");
      }

      return { token: generateToken(user), user };
    },

    createPost: async (parent, args, context) => {
      verifierConnexion(context);
      return await Post.create({
        title: args.input.title,
        content: args.input.content,
        author: context.user.id,
      });
    },

    updatePost: async (parent, args, context) => {
      verifierConnexion(context);
      const post = await trouverArticleDeLUtilisateur(args.id, context);

      if (args.input.title !== undefined && args.input.title !== null) {
        post.title = args.input.title;
      }
      if (args.input.content !== undefined && args.input.content !== null) {
        post.content = args.input.content;
      }

      return await post.save();
    },

    deletePost: async (parent, args, context) => {
      verifierConnexion(context);
      const post = await trouverArticleDeLUtilisateur(args.id, context);

      await Comment.deleteMany({ post: post._id });
      await post.deleteOne();
      return true;
    },
  },

  Post: {
    author: async (parent, args, context) => {
      return await context.userLoader.load(parent.author);
    },
    comments: async (parent) => {
      return await Comment.find({ post: parent.id }).sort({ createdAt: 1 });
    },
    createdAt: (parent) => parent.createdAt.toISOString(),
  },

  Comment: {
    author: async (parent, args, context) => {
      return await context.userLoader.load(parent.author);
    },
    post: async (parent) => {
      return await Post.findById(parent.post);
    },
    createdAt: (parent) => parent.createdAt.toISOString(),
  },
};

export default resolvers;