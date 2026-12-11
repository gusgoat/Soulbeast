(function (scope) {
  'use strict';
  function open({before, after, beforeArt, afterArt, text, onClose}) {
    const dialog = document.createElement('dialog');
    dialog.className = 'evolution-result';
    dialog.setAttribute('aria-labelledby', 'evolution-result-title');

    function node(tag, className, value) {
      const el = document.createElement(tag);
      el.className = className;
      if (value) el.textContent = value;
      return el;
    }
    function form(label, name, art, next) {
      const card = node('figure', next ? 'evolution-form evolved' : 'evolution-form');
      const portrait = node('div', 'evolution-profile');
      portrait.innerHTML = art;
      portrait.setAttribute('aria-hidden', 'true');
      card.append(node('small', 'evolution-form-label', label), portrait, node('figcaption', '', name));
      return card;
    }
    const title = node('h2', '', text('ยินดีด้วย! อสูรพัฒนาร่างแล้ว', 'Congratulations! Your beast evolved', '恭喜！你的异兽进化了'));
    title.id = 'evolution-result-title';
    const forms = node('div', 'evolution-forms');
    const arrow = node('span', 'evolution-arrow', '→');
    arrow.setAttribute('aria-hidden', 'true');
    forms.append(form(text('ร่างเดิม', 'Previous form', '原形态'), before, beforeArt), arrow,
      form(text('ร่างใหม่', 'New form', '新形态'), after, afterArt, true));
    const actions = document.createElement('form');
    actions.method = 'dialog';
    const button = node('button', 'evolution-continue', text('เล่นต่อ', 'Continue', '继续'));
    button.autofocus = true;
    actions.append(button);
    dialog.append(title, forms, actions);
    dialog.addEventListener('close', () => {
      dialog.remove();
      onClose();
    }, {once: true});
    document.body.append(dialog);
    try {
      dialog.showModal();
    } catch (error) {
      dialog.remove();
      throw error;
    }
  }
  scope.SoulbeastEvolution = {open};
})(window);
