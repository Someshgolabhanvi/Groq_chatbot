
import { getGroqUserError } from "../src/utils/groqError.utils.js";

const error = new Error(
  "Rate limit reached on tokens per day"
);

error.status = 429;
error.error = {
  type: "tokens",
  message: "Rate limit reached on tokens per day"
};

console.log(getGroqUserError(error));
