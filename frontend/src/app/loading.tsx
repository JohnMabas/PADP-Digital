import { Spinner } from '@/components/ui';

export default function Loading() {
  return (
    <div className="container-content py-16">
      <Spinner label="Loading page..." />
    </div>
  );
}
