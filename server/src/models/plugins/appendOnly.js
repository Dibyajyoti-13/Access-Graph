const BLOCKED_MUTATIONS = [
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'replaceOne',
  'findOneAndReplace',
  'deleteOne',
  'deleteMany',
  'findOneAndDelete'
];

/**
 * Attaches Mongoose middleware that blocks updates and deletes so
 * forensic records remain append-only at the application/ORM layer.
 */
export function enforceAppendOnly(schema, modelLabel) {
  for (const op of BLOCKED_MUTATIONS) {
    schema.pre(op, function blockMutation() {
      throw new Error(`${modelLabel} is append-only: "${op}" is not allowed`);
    });
  }
}
