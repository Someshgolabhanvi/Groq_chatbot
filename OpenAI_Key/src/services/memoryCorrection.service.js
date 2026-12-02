
import {
  saveMemory,
  updateMemoryByCategory,
  deleteMemoryByContent,
  replaceMemoryValue
} from "./memory.store.js";

const clean = (value) =>
  value.trim().replace(/[.!?]+$/, "").trim();

export const processMemoryCorrection = async (userId, message) => {
  if (typeof message !== "string" || !message.trim()) {
    return { handled: false };
  }

  const text = message.trim();
  let match;

  // 1. Replace an existing skill.
  // Example: I use TypeScript instead of JavaScript.
  match = text.match(
    /^(?:actually,?\s*)?i use ([a-z0-9+#. -]{2,60}) instead of ([a-z0-9+#. -]{2,60})[.!?]*$/i
  );

  if (match) {
    const newSkill = clean(match[1]);
    const oldSkill = clean(match[2]);

    const deleted = await deleteMemoryByContent(userId, oldSkill);

    if (deleted?.ambiguous) {
      return {
        handled: true,
        action: "clarification",
        message: `I found multiple memories for ${oldSkill}. Which one would you like me to replace?`
      };
    }

    await saveMemory(
      userId,
      `I know ${newSkill}.`,
      "skills"
    );

    return {
      handled: true,
      action: "replace",
      updated: true,
      message: deleted
        ? `Updated your skill from ${oldSkill} to ${newSkill}.`
        : `Added ${newSkill}. I couldn't find an existing ${oldSkill} memory to replace.`
    };
  }

  // 2. Remove an existing skill.
  // Example: I no longer use JavaScript.
  match = text.match(
    /^(?:actually,?\s*)?i no longer (?:use|know|work with) ([a-z0-9+#. -]{2,60})[.!?]*$/i
  );

  if (match) {
    const target = clean(match[1]);

    const deleted = await deleteMemoryByContent(userId, target);

    if (deleted?.ambiguous) {
      return {
        handled: true,
        action: "clarification",
        message: `I found multiple memories for ${target}. Which one would you like me to remove?`
      };
    }

    return {
      handled: true,
      action: "delete",
      updated: Boolean(deleted),
      message: deleted
        ? `Removed the memory about ${target}.`
        : `I couldn't find an existing memory about ${target}.`
    };
  }

  // 3. Correct years of experience.
  // Supports:
  // Actually, I have 3 years of experience.
  // Actually, I have 3 years of experience working with React.
  // My experience is now 3 years.
  match = text.match(
    /^(?:actually,?\s*)?(?:i have|my experience is now|i now have)\s+(\d+(?:\.\d+)?)\s*(years?|yrs?)\s*(?:of\s*)?(?:experience|exp)?(?:\s+working\s+with\s+(.{1,100}))?[.!?]*$/i
  );

  if (match) {
    const years = Number(match[1]);

    if (years <= 0 || years > 60) {
      return {
        handled: true,
        action: "invalid",
        message: "Please provide a valid number of years of experience."
      };
    }

    const technology = match[3]
      ? clean(match[3])
      : null;

    const content = technology
      ? `I have ${years} years of experience working with ${technology}.`
      : `I have ${years} years of experience.`;

    const result = await updateMemoryByCategory(
      userId,
      content,
      "experience",
      "experience"
    );

    if (result?.ambiguous) {
      return {
        handled: true,
        action: "clarification",
        message:
          "I found multiple possible experience memories. Which one would you like me to update?"
      };
    }

    return {
      handled: true,
      action: "update",
      updated: Boolean(result),
      message: result
        ? `Updated your experience to ${years} years${technology ? ` working with ${technology}` : ""}.`
        : "I couldn't update your experience memory. Please try again."
    };
  }

  // 4. Add a new skill.
  // Example: I also know TypeScript.
  match = text.match(
    /^(?:actually,?\s*)?(?:i also know|i also use|i know|i have experience with)\s+([a-z0-9+#. -]{2,60})[.!?]*$/i
  );

  if (match) {
    const skill = clean(match[1]);

    const result = await saveMemory(
      userId,
      `I know ${skill}.`,
      "skills"
    );

    return {
      handled: true,
      action: "add",
      updated: Boolean(result),
      message: result
        ? `Added ${skill} to your skills.`
        : `I couldn't save ${skill}. Please try again.`
    };
  }

  // 5. Correct the user's profession.
  // Example: I am now a senior developer.
  match = text.match(
    /^(?:actually,?\s*)?i am now (?:a|an)\s+(.{3,150})[.!?]*$/i
  );

  if (match) {
    const profession = clean(match[1]);

    const result = await saveMemory(
      userId,
      `I am a ${profession}.`,
      "profession",
      "profession"
    );

    return {
      handled: true,
      action: "update",
      updated: Boolean(result),
      message: result
        ? `Updated your profession to ${profession}.`
        : "I couldn't update your profession. Please try again."
    };
  }

  // 6. Correct an existing project detail or codename.
  // Example:
  // Remember that my test project codename is VectorGamma instead of VectorAlpha.
  match = text.match(
    /^(?:remember that\s+)?my\s+(.{2,80}?)\s+is\s+(.{2,60}?)\s+instead of\s+(.{2,60})[.!?]*$/i
  );

  if (match) {
    const subject = clean(match[1]);
    const newValue = clean(match[2]);
    const oldValue = clean(match[3]);

    const result = await replaceMemoryValue(
      userId,
      oldValue,
      newValue
    );

    if (result?.ambiguous) {
      return {
        handled: true,
        action: "clarification",
        message: `I found multiple memories containing ${oldValue}. Which one should I update?`
      };
    }

    return {
      handled: true,
      action: result ? "update" : "not_found",
      updated: Boolean(result),
      message: result
        ? `Updated ${subject} from ${oldValue} to ${newValue}.`
        : `I couldn't find an existing memory containing ${oldValue}.`
    };
  }

    // 7. Forget an existing memory.
  // Examples:
  // Forget my sample deployment environment.
  // Forget my testing project codename.
  // Delete my project details.
  match = text.match(
    /^(?:please\s+)?(?:forget|delete|remove)\s+(?:my\s+)?(.{2,150}?)[.!?]*$/i
  );

  if (match) {
    const target = clean(match[1]);

    const result = await deleteMemoryByContent(userId, target);

    if (result?.ambiguous) {
      return {
        handled: true,
        action: "clarification",
        message: `I found multiple memories matching "${target}". Which one would you like me to forget?`
      };
    }

    return {
      handled: true,
      action: "delete",
      updated: Boolean(result),
      message: result
        ? `I've removed the memory about ${target}.`
        : `I couldn't find a memory matching "${target}".`
    };
  }

  return { handled: false };
};
