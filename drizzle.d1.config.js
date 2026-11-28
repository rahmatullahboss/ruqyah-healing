// Schema generation only; never points at a production database.
export default {
  schema: './src/db/schema.d1.js',
  out: './migrations-d1',
  dialect: 'sqlite',
};
