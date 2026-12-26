import { useNavigate } from 'react-router';
import { MenuForm } from '@/features/menus/components/menu-form';
import { useAddMenu } from '@/features/menus/queries';
import { usePageTitle } from '@/shared/hooks/use-page-title';

export const NewMenuPage = () => {
  usePageTitle('New menu');
  const navigate = useNavigate();
  const { mutateAsync } = useAddMenu();

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">New menu</h1>
      <MenuForm
        initialValues={{ startDate: '', endDate: '' }}
        save={mutateAsync}
        onCancel={() => {
          void navigate('/menus');
        }}
        onSaved={({ id }) => {
          void navigate(`/menus/${id}`, { replace: true });
        }}
      />
    </main>
  );
};
