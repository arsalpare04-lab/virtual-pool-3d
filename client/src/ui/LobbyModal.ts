import { type Format, type MatchOptions, type Race } from '../../../shared/rules/MatchOptions.js';
import { serverOrigin } from '../network/NetworkClient.js';
import { element, type Mode } from './HUD.js';

export class LobbyModal {
  private dialog = element<HTMLDialogElement>('lobby');
  private code = '';

  constructor(actions: { local: (mode: Exclude<Mode, 'online'>, options: MatchOptions) => void; create: (options: MatchOptions) => void; join: (code: string) => void; leave: () => void }) {
    element('modes').addEventListener('click', () => this.open());
    element('room-chip').addEventListener('click', () => this.open());
    element('close-lobby').addEventListener('click', () => this.close());
    this.dialog.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(button => {
      button.addEventListener('click', () => { actions.local(button.dataset.mode as Exclude<Mode, 'online'>, this.options()); this.close(); });
    });
    element('create-room').addEventListener('click', () => actions.create(this.options()));
    element('join-form').addEventListener('submit', event => {
      event.preventDefault();
      actions.join(element<HTMLInputElement>('join-code').value.trim().toUpperCase());
    });
    element('leave-room').addEventListener('click', () => { actions.leave(); this.room(''); this.status(''); });
    element('copy-invite').addEventListener('click', async () => {
      const invite = new URL('/', serverOrigin);
      invite.searchParams.set('room', this.code);
      try {
        await navigator.clipboard.writeText(invite.href);
        this.status('Invite link copied');
      } catch {
        this.status(invite.href);
      }
    });
  }

  private options(): MatchOptions {
    return {
      format: element<HTMLSelectElement>('match-format').value as Format,
      race: Number(element<HTMLSelectElement>('match-race').value) as Race,
      kitchenOnScratch: element<HTMLInputElement>('kitchen-on-scratch').checked,
    };
  }

  open(code?: string) {
    if (!this.dialog.open) this.dialog.showModal();
    if (code) element<HTMLInputElement>('join-code').value = code;
  }

  close() { this.dialog.close(); }

  room(code: string) {
    this.code = code;
    element('room-actions').hidden = !!code;
    element('share-room').hidden = !code;
    element('invite-code').textContent = code;
  }

  status(message: string) { element('lobby-status').textContent = message; }
}
