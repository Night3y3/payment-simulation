export const Chevron = ({ isOpen }: { isOpen: boolean }) => (
  <span
    aria-hidden="true"
    className={`mt-2 h-2 w-2 shrink-0 border-b-2 border-r-2 border-muted transition-transform motion-reduce:transition-none ${isOpen ? "rotate-45" : "-rotate-45"}`}
  />
);
