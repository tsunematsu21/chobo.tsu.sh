export default defineAppConfig({
  ui: {
    button: {
      slots: {
        base: "hig-control hig-button font-medium",
        leadingIcon: "shrink-0",
        trailingIcon: "shrink-0",
      },
    },
    input: {
      slots: {
        base: "hig-control hig-field",
      },
    },
    select: {
      slots: {
        base: "hig-control hig-picker",
        content: "hig-menu shadow-xl",
        item: "hig-menu-item before:rounded-md",
      },
    },
    selectMenu: {
      slots: {
        base: "hig-control hig-picker",
        content: "hig-menu shadow-xl",
        item: "hig-menu-item before:rounded-md",
      },
    },
    popover: {
      slots: {
        content: "hig-menu shadow-xl",
      },
    },
    dropdownMenu: {
      slots: {
        content: "hig-menu shadow-xl",
        item: "hig-menu-item before:rounded-md",
      },
    },
    modal: {
      slots: {
        overlay: "bg-black/35",
        content: "hig-dialog shadow-2xl",
        title: "hig-dialog-title font-semibold",
        close: "hig-close rounded-full",
      },
    },
    card: {
      slots: {
        root: "hig-card rounded-2xl",
      },
    },
    switch: {
      slots: {
        root: "hig-switch-row",
        container: "hig-switch-container",
        base: "hig-switch rounded-full",
        thumb: "hig-switch-thumb",
      },
    },
  },
});
