const TOOL_DIRECTIVE = /^\s*(eslint-(disable|enable)|@ts-expect-error|\/\s*<reference)/;

export default {
  meta: {
    type: "suggestion",
    schema: [],
    messages: {
      comment:
        "Pas de commentaire de bloc ni de JSDoc (ADR 0046 amendée) : un choix s'explique par un commentaire de ligne, un nom, un test ou une ADR.",
    },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (comment.type === "Block" && !TOOL_DIRECTIVE.test(comment.value)) {
            context.report({ loc: comment.loc, messageId: "comment" });
          }
        }
      },
    };
  },
};
