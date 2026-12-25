export function hideDeveloperTools(menu: Electron.Menu) {
  const view = menu.items.find((item) => item.role?.toLowerCase() === 'viewmenu');
  const toggle = view?.submenu?.items.find((item) => item.role?.toLowerCase() === 'toggledevtools');
  if (!toggle) {
    return;
  }
  // Hidden menu items can still respond to their accelerators.
  toggle.enabled = false;
  toggle.visible = false;
}
