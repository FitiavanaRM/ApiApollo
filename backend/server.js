import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "./config/db.js";
import User from "./models/User.js";
import Post from "./models/Post.js";
import Comment from "./models/Comment.js";

await connectDB();

const user = await User.create({
  username: "test_modeles",
  email: "test_modeles@example.com",
  password: "hash_bidon",
});

const post = await Post.create({
  title: "Article de test",
  content: "Contenu de test",
  author: user._id,
});

const comment = await Comment.create({
  content: "Commentaire de test",
  author: user._id,
  post: post._id,
});

const postTrouve = await Post.findById(post._id).populate("author");
const commentaires = await Comment.find({ post: post._id });

console.log("Auteur de l'article :", postTrouve.author.username);
console.log("Nombre de commentaires :", commentaires.length);
console.log("createdAt présent :", Boolean(postTrouve.createdAt));

await Comment.deleteMany({ _id: comment._id });
await Post.deleteMany({ _id: post._id });
await User.deleteMany({ _id: user._id });

console.log("Étape 4 OK : les modèles fonctionnent.");
await mongoose.connection.close();