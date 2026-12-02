
import { Resend } from "resend";
import config from "../config/config.js";

import logger, {
  getSafeErrorMetadata
} from "../utils/logger.js";

const resend = new Resend(config.email.apiKey);

export const sendEmail = async ({ to, subject, html, text }) => {
  if (!config.email.apiKey) {
    throw new Error("RESEND_API_KEY is not configured");
  }

  if (!config.email.fromEmail) {
    throw new Error("RESEND_FROM_EMAIL is not configured");
  }

  try {
    const { data, error } = await resend.emails.send({
      from: config.email.fromEmail,
      to,
      subject,
      html,
      text
    });

    if (error) {
      logger.error({
        provider: "resend",
        errorName: error.name,
        errorMessage: error.message,
        errorStatusCode: error.statusCode,
        errorCode: error.code
      }, "Email delivery failed");

      throw new Error("Unable to send email");
    }

    logger.debug(
      {
        provider: "resend",
        operation: "email_delivery"
      },
      "Email delivered successfully"
    );

    return data;
  } catch (error) {
    // Avoid logging the original provider error or email contents.
    if (error.message === "Unable to send email") {
      throw error;
    }

    logger.error(
      {
        provider: "resend",
        ...getSafeErrorMetadata(error)
      },
      "Email service request failed"
    );

    throw new Error("Unable to send email");
  }
};
