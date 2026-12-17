describe("Home Page", () => {
  beforeEach(() => {
    cy.visit("/");
  });

  it("loads successfully", () => {
    cy.title().should("include", "Home");
  });

  it("shows navigation", () => {
    cy.get("nav").should("be.visible");
  });

  it("has hero section", () => {
    cy.get("h1").should("be.visible");
  });
});

describe("Home Page - Interactive", () => {
  it("button click works", () => {
    cy.visit("/");
    cy.get("button").click();
    cy.get("#result").should("contain", "Clicked!");
  });

  it("form submission", () => {
    cy.visit("/contact");
    cy.get('input[name="email"]').type("test@example.com");
    cy.get('textarea[name="message"]').type("Hello!");
    cy.get('button[type="submit"]').click();
    cy.get(".success").should("be.visible");
  });
});