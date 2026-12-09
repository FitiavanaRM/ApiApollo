import "dotenv/config";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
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

const emailsDeTest = ["alice_test@example.com", "bob_test@example.com"];

const nettoyer = async () => {
  const users = await User.find({ email: { $in: emailsDeTest } });
  const ids = users.map((u) => u._id);
  const posts = await Post.find({ author: { $in: ids } });
  await Comment.deleteMany({ post: { $in: posts.map((p) => p._id) } });
  await Post.deleteMany({ author: { $in: ids } });
  await User.deleteMany({ _id: { $in: ids } });
};

const executer = async (query, variables = {}, contextValue = {}) => {
  const { body } = await server.executeOperation(
    { query, variables },
    { contextValue }
  );
  return body.singleResult;
};

let echecs = 0;
const verifier = (nom, condition) => {
  console.log(condition ? "OK     :" : "ÉCHEC  :", nom);
  if (!condition) echecs++;
};

const REGISTER = `
  mutation ($input: RegisterInput!) {
    register(input: $input) { token user { id username email } }
  }
`;
const LOGIN = `
  mutation ($email: String!, $password: String!) {
    login(email: $email, password: $password) { token user { username } }
  }
`;
const CREATE_POST = `
  mutation ($input: CreatePostInput!) {
    createPost(input: $input) { id title content author { username } }
  }
`;
const UPDATE_POST = `
  mutation ($id: ID!, $input: UpdatePostInput!) {
    updatePost(id: $id, input: $input) { id title content }
  }
`;
const DELETE_POST = `
  mutation ($id: ID!) { deletePost(id: $id) }
`;

try {
  await nettoyer();

  // 1. register
  const r1 = await executer(REGISTER, {
    input: { username: "alice_test", email: "alice_test@example.com", password: "motdepasse123" },
  });
  verifier("register alice retourne un token", Boolean(r1.data?.register?.token));

  const alice = await User.findOne({ email: "alice_test@example.com" });
  verifier("le mot de passe est haché en base", alice.password.startsWith("$2"));

  // 2. register en double
  const r2 = await executer(REGISTER, {
    input: { username: "alice_test", email: "alice_test@example.com", password: "motdepasse123" },
  });
  verifier("register en double refusé (BAD_USER_INPUT)", r2.errors?.[0]?.extensions?.code === "BAD_USER_INPUT");

  // 3. register bob
  await executer(REGISTER, {
    input: { username: "bob_test", email: "bob_test@example.com", password: "motdepasse456" },
  });
  const bob = await User.findOne({ email: "bob_test@example.com" });
  verifier("bob créé", Boolean(bob));

  // 4. login correct
  const r4 = await executer(LOGIN, { email: "alice_test@example.com", password: "motdepasse123" });
  const token = r4.data?.login?.token;
  verifier("login correct retourne un token", Boolean(token));
  verifier("le token contient l'id d'alice", jwt.verify(token, process.env.JWT_SECRET).id === alice.id);

  // 5. login incorrect
  const r5 = await executer(LOGIN, { email: "alice_test@example.com", password: "mauvais" });
  verifier("login incorrect refusé (UNAUTHENTICATED)", r5.errors?.[0]?.extensions?.code === "UNAUTHENTICATED");

  // 6. createPost sans connexion
  const r6 = await executer(CREATE_POST, { input: { title: "Titre", content: "Contenu" } });
  verifier("createPost sans connexion refusé (UNAUTHENTICATED)", r6.errors?.[0]?.extensions?.code === "UNAUTHENTICATED");

  // 7. createPost avec alice
  const r7 = await executer(
    CREATE_POST,
    { input: { title: "Titre initial", content: "Contenu initial" } },
    { user: alice }
  );
  const postId = r7.data?.createPost?.id;
  verifier("createPost avec alice fonctionne", r7.data?.createPost?.author?.username === "alice_test");

  // 8. updatePost par alice (titre seulement)
  const r8 = await executer(UPDATE_POST, { id: postId, input: { title: "Titre modifié" } }, { user: alice });
  verifier(
    "updatePost par l'auteur : titre modifié, contenu conservé",
    r8.data?.updatePost?.title === "Titre modifié" && r8.data?.updatePost?.content === "Contenu initial"
  );

  // 9. updatePost par bob
  const r9 = await executer(UPDATE_POST, { id: postId, input: { title: "Piratage" } }, { user: bob });
  verifier("updatePost par un autre utilisateur refusé (FORBIDDEN)", r9.errors?.[0]?.extensions?.code === "FORBIDDEN");

  // 10. deletePost par bob
  const r10 = await executer(DELETE_POST, { id: postId }, { user: bob });
  verifier("deletePost par un autre utilisateur refusé (FORBIDDEN)", r10.errors?.[0]?.extensions?.code === "FORBIDDEN");

  // 11. deletePost avec id invalide
  const r11 = await executer(DELETE_POST, { id: "abc" }, { user: alice });
  verifier("deletePost avec id invalide : NOT_FOUND", r11.errors?.[0]?.extensions?.code === "NOT_FOUND");

  // 12. deletePost par alice
  const r12 = await executer(DELETE_POST, { id: postId }, { user: alice });
  verifier("deletePost par l'auteur retourne true", r12.data?.deletePost === true);
  verifier("l'article n'existe plus en base", (await Post.findById(postId)) === null);

  console.log(echecs === 0 ? "Étape 7 OK : les mutations fonctionnent." : `${echecs} test(s) en échec.`);
} catch (error) {
  console.error("ERREUR INATTENDUE :", error);
} finally {
  await nettoyer();
  await server.stop();
  await mongoose.connection.close();
}