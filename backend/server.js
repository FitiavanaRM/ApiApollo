import { buildSchema } from "graphql";
import typeDefs from "./graphql/typeDefs.js";

const schema = buildSchema(typeDefs);

console.log("Queries :", Object.keys(schema.getQueryType().getFields()).join(", "));
console.log("Mutations :", Object.keys(schema.getMutationType().getFields()).join(", "));
console.log("User contient password :", "password" in schema.getType("User").getFields());
console.log("Étape 5 OK : le schéma est valide.");