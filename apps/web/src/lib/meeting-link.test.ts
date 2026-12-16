import { describe, expect, it } from "vitest";
import { meetingLink, meetingService } from "./meeting-link";

describe("meetingLink", () => {
  it.each([
    ["https://meet.google.com/abc-defg-hij", "https://meet.google.com/abc-defg-hij"],
    ["meet.google.com/abc-defg-hij", "https://meet.google.com/abc-defg-hij"],
    ["abc-defg-hij", "https://meet.google.com/abc-defg-hij"],
    ["Join with Google Meet: https://meet.google.com/abc-defg-hij\nOr dial: 123", "https://meet.google.com/abc-defg-hij"],
  ])("accepts %s", (input, out) => expect(meetingLink(input)).toBe(out));

  it.each(["", "hello", "http://meet.google.com/abc", "javascript:alert(1)", "https://user:pw@meet.google.com/x", "https://localhost"])("refuses %s", (input) => expect(meetingLink(input)).toBeNull());
});

describe("meetingService", () => {
  it("names the service", () => {
    expect(meetingService("https://meet.google.com/a")).toBe("Google Meet");
    expect(meetingService("https://us02web.zoom.us/j/1")).toBe("Zoom");
    expect(meetingService("https://zoom.us.evil.example/j/1")).toBe("zoom.us.evil.example");
  });
});
