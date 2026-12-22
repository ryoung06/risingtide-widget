import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Widget } from '@opencx/widget-react';
import { BotMessageRouter } from './components/BotMessageRouter';
const WIDGET_TOKEN = 'fce061543ff027fee380c05938e3128e';
// On phones the site has a 72px sticky bar (Call / Tours / Rentals / Book Now) at the bottom:
// sit the bubble above it so Book Now stays visible.
export const PHONE_QUERY = '(max-width: 767px)';
const bubbleBottom = () => (window.matchMedia && window.matchMedia(PHONE_QUERY).matches ? 90 : 20);
let mounted = false;
// open = true when the guest already tapped the stand-in bubble from loader.js.
function mount(open = false) {
  if (mounted) return;
  mounted = true;
  const container = document.createElement('div');
  container.id = 'risingtide-widget-root';
  document.body.appendChild(container);
  createRoot(container).render(
    <StrictMode>
      <Widget
        options={{
          token: WIDGET_TOKEN,
          bot: { name: 'RTE Adventure Bot' },
          initialMessages: [
            "Hi! I'm the RTE Adventure Bot. Ask me anything about our tours, or pick one below to get started.",
          ],
          initialQuestions: [
            'Kayak Tours',
            'Boat Tours',
            'Rentals',
            'Shop Outdoor Gear',
            'Check Availability',
          ],
          initialQuestionsPosition: 'welcome',
          theme: { primaryColor: '#0A6E76', widgetTrigger: { offset: { bottom: bubbleBottom() } } },
          isOpen: open || undefined,
        }}
        components={[
          { key: 'bot_message', component: BotMessageRouter },
        ]}
      />
    </StrictMode>
  );
}
// loader.js sets window.RTE_CHAT_LAZY and calls RisingTideChat.mount() itself; a plain
// <script src="widget.js"> (the old test page) still mounts on its own.
(window as any).RisingTideChat = { mount };
if (!(window as any).RTE_CHAT_LAZY) {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => mount());
  else mount();
}
