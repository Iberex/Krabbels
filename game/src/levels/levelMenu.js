import { LEVELS, TUTORIAL, EERSTE } from "./levels.js";

const buttonStyle = "padding: 6px 12px; font-size: 14px; cursor: pointer;";

export function addLevelMenu(scene) {
  document.getElementById("test-menu")?.remove();

  const wrapper = document.createElement("div");
  wrapper.id = "test-menu";

  const menu = document.createElement("div");
  menu.style.cssText =
    "position: fixed; top: 8px; left: 50%; transform: translateX(-50%); z-index: 10; display: flex; gap: 6px;";

  TUTORIAL.forEach((level, i) => {
    const button = document.createElement("button");
    button.textContent = `Tutorial ${i + 1}`;
    button.style.cssText = buttonStyle;
    button.addEventListener("click", () => {
      button.blur();
      scene.goToLevel(i + EERSTE);
    });
    menu.appendChild(button);
  });

  LEVELS.forEach((level, i) => {
    const button = document.createElement("button");
    button.textContent = `Level ${i + 1}`;
    button.style.cssText = buttonStyle;
    button.addEventListener("click", () => {
      button.blur();
      scene.goToLevel(i + 1);
    });
    menu.appendChild(button);
  });

  wrapper.appendChild(menu);
  document.body.appendChild(wrapper);
}
