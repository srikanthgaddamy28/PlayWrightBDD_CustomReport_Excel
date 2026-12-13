Feature: OrangeHRM employee self service

  @TC0001
  Scenario: Sign in to the dashboard
    Given I open the OrangeHRM login page
    When I sign in with the configured account
    Then I should see the authenticated dashboard

  @TC0002
  Scenario: Reject invalid credentials
    Given I open the OrangeHRM login page
    When I submit invalid credentials
    Then the login form should report invalid credentials

  @TC0003
  Scenario: Require both login fields
    Given I open the OrangeHRM login page
    When I submit the empty login form
    Then the username and password should each be marked required

  @TC0004
  Scenario: Cancel a password reset
    Given I open the OrangeHRM login page
    When I open the password reset form
    And I cancel the password reset
    Then I should be back on the login page

  @TC0005
  Scenario: Filter and restore the navigation menu
    Given I am signed in to OrangeHRM
    When I filter the navigation menu by "Leave"
    Then the menu should contain only "Leave"
    When I clear the navigation filter
    Then the menu should show Leave and PIM again

  @TC0006
  Scenario: Search for an unknown employee ID
    Given I am signed in to OrangeHRM
    When I open "PIM" from the navigation menu
    And I search the employee list for an unused ID
    Then the employee list should report no matching records

  @TC0007
  Scenario: Open the leave list filters
    Given I am signed in to OrangeHRM
    When I open "Leave" from the navigation menu
    Then the leave list should offer date and status filters

  @TC0008
  Scenario: Reset the directory employee search
    Given I am signed in to OrangeHRM
    When I open "Directory" from the navigation menu
    And I select an employee from the directory suggestions
    And I reset the directory filters
    Then the directory employee filter should be empty

  @TC0009
  Scenario: View personal details in My Info
    Given I am signed in to OrangeHRM
    When I open "My Info" from the navigation menu
    Then my personal details should show first and last name fields

  @TC0010
  Scenario: Sign out from the account menu
    Given I am signed in to OrangeHRM
    When I sign out using the account menu
    Then I should be back on the login page

  @api
  @TC0011
  Scenario: List job titles through the API
    Given I am signed in to OrangeHRM
    Then the Job Titles API should return the first page with a limit of 2

  @api
  @TC0012
  Scenario: Look up a job title by ID through the API
    Given I am signed in to OrangeHRM
    Then looking up a listed job title by ID should return its ID and title
