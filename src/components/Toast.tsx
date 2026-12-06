import type { ToastMessage } from '../types'

export function Toast({ message }: { message: ToastMessage | null }) {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-20 z-[60] flex justify-center px-4"
      role="status"
      aria-live="polite"
    >
      {message ? (
        <div
          key={message.id}
          className="toast-in max-w-[90vw] rounded-lg bg-zinc-100 px-4 py-2.5 text-center text-sm font-semibold text-zinc-950 shadow-lg shadow-black/40"
        >
          {message.text}
        </div>
      ) : null}
    </div>
  )
}
