import "dotenv/config";
import express from "express";
import cors from "cors";
import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@as-integrations/express5";
import connectDB from "./config/db.js";
import typeDefs from "./graphql/typeDefs.js";
import resolvers from "./graphql/resolvers.js";
import getUserFromRequest from "./middleware/auth.js";
import createUserLoader from "./dataloaders/userLoader.js";

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET est manquant dans le fichier .env");
  process.exit(1);
}

await connectDB();

const app = express();
const server = new ApolloServer({ typeDefs, resolvers });
await server.start();

app.use(
  "/graphql",
  cors(),
  express.json(),
  expressMiddleware(server, {
    context: async ({ req }) => {
      const user = await getUserFromRequest(req);
      return {
        user,
        userLoader: createUserLoader(),
      };
    },
  })
);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Serveur prêt : http://localhost:${PORT}/graphql`);
});