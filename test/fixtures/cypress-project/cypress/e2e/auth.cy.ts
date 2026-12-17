describe("Authentication", () => {
  it("login with valid credentials", () => {
    cy.visit("/login");
    cy.get('input[name="username"]').type("user");
    cy.get('input[name="password"]').type("pass");
    cy.get('button[type="submit"]').click();
    cy.url().should("include", "/dashboard");
  });

  it("rejects invalid credentials", () => {
    cy.visit("/login");
    cy.get('input[name="username"]').type("wrong");
    cy.get('input[name="password"]').type("wrong");
    cy.get('button[type="submit"]').click();
    cy.get(".error").should("contain", "Invalid credentials");
  });

  it("logout works", () => {
    cy.visit("/dashboard");
    cy.contains("button", "Logout").click();
    cy.url().should("include", "/login");
  });
});