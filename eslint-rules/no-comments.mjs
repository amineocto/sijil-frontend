const TOOL_DIRECTIVE = /^\s*(eslint-(disable|enable)|@ts-expect-error|\/\s*<reference)/;

export default {
  meta: {
    type: "suggestion",
    schema: [],
    messages: {
      comment:
        "Aucun commentaire dans le code (ADR 0046) : dites-le par un nom, un test ou une ADR.",
    },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (!TOOL_DIRECTIVE.test(comment.value)) {
            context.report({ loc: comment.loc, messageId: "comment" });
          }
        }
      },
    };
  },
};
