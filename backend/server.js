import "dotenv/config";
import mongoose from "mongoose";
import { ApolloServer } from "@apollo/server";
import connectDB from "./config/db.js";
import typeDefs from "./graphql/typeDefs.js";
import resolvers from "./graphql/resolvers.js";
import User from "./models/User.js";
import Post from "./models/Post.js";
import Comment from "./models/Comment.js";

await connectDB();

const server = new ApolloServer({ typeDefs, resolvers });
await server.start();

const executer = async (query, contextValue = {}) => {
  const { body } = await server.executeOperation({ query }, { contextValue });
  const resultat = body.singleResult;
  if (resultat.errors) {
    throw new Error(JSON.stringify(resultat.errors));
  }
  return resultat.data;
};

const user = await User.create({
  username: "test_resolvers",
  email: "test_resolvers@example.com",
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

try {
  const d1 = await executer(`query { users { id username email } }`);
  console.log("users : OK,", d1.users.length, "utilisateur(s) trouvé(s)");

  const d2 = await executer(`query { user(id: "${user.id}") { username email } }`);
  console.log("user(id) : OK ->", d2.user.username);

  const d3 = await executer(`query { user(id: "abc") { username } }`);
  console.log("user(id invalide) : OK ->", d3.user);

  const d4 = await executer(`
    query {
      posts {
        title
        createdAt
        author { username }
        comments { content author { username } }
      }
    }
  `);
  const p = d4.posts[0];
  console.log("posts : OK ->", p.title, "| auteur :", p.author.username, "|", p.comments.length, "commentaire(s)");
  console.log("createdAt :", p.createdAt);

  const d5 = await executer(`query { post(id: "${post.id}") { title comments { post { title } } } }`);
  console.log("post(id) : OK ->", d5.post.title, "| comment.post :", d5.post.comments[0].post.title);

  const d6 = await executer(`query { me { username } }`);
  console.log("me sans token : OK ->", d6.me);

  const d7 = await executer(`query { me { username } }`, { user });
  console.log("me avec user simulé : OK ->", d7.me.username);

  console.log("Étape 6 OK : les queries fonctionnent.");
} catch (error) {
  console.error("ÉCHEC :", error.message);
} finally {
  await Comment.deleteMany({ _id: comment._id });
  await Post.deleteMany({ _id: post._id });
  await User.deleteMany({ _id: user._id });
  await server.stop();
  await mongoose.connection.close();
}