// Ratings backend (optional). Leave formUrl empty to keep ratings on this device only.
// To collect votes from everyone, create a Google Form with 4 short-answer questions, then fill in below
// (see README "Collecting ratings").
window.RATING_CONFIG = {
  formUrl: "",                       // e.g. "https://docs.google.com/forms/d/e/<FORM_ID>/formResponse"
  fields: { headline: "", vote: "", mode: "", topic: "" }   // e.g. "entry.1234567890"
};
