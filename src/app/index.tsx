import { Home } from '@/features/Home';
import { Welcome } from '@/features/Welcome';
import { useAccess } from '@/library/access';

export default function Index() {
  return useAccess((s) => s.level) === 'none' ? <Welcome /> : <Home />;
}
