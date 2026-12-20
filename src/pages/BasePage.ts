import { Page, Locator } from '@playwright/test';

/**
 * Shared behaviour for every ParaBank page:
 * the page heading and the left-hand "Account Services" menu shown after login.
 */
export abstract class BasePage {
  readonly page: Page;
  readonly pageTitle: Locator;
  readonly welcomeText: Locator;
  protected readonly leftMenu: Locator;

  constructor(page: Page) {
    this.page = page;
    // ParaBank renders every page heading as <h1 class="title">
    this.pageTitle = page.locator('#rightPanel h1.title').first();
    this.welcomeText = page.locator('#leftPanel p.smallText');
    this.leftMenu = page.locator('#leftPanel');
  }

  protected menuLink(name: string): Locator {
    return this.leftMenu.getByRole('link', { name, exact: true });
  }

  async goToAccountsOverview() { await this.menuLink('Accounts Overview').click(); }
  async goToOpenNewAccount()   { await this.menuLink('Open New Account').click(); }
  async goToTransferFunds()    { await this.menuLink('Transfer Funds').click(); }
  async goToBillPay()          { await this.menuLink('Bill Pay').click(); }
  async logout()               { await this.menuLink('Log Out').click(); }

  get logoutLink(): Locator {
    return this.menuLink('Log Out');
  }
}
