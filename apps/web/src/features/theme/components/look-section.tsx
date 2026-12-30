import { Switch } from '@/shared/ui/switch';
import { useTheme } from '../theme-context';
import { FridgeSwitch } from '../fridge/fridge-switch';

export const LookSection = () => {
  const { preference, setPreference, chosenTheme, shownTheme } = useTheme();

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Look</h2>
      <div className="divide-y border-y">
        <div className="flex min-h-24 items-center justify-between gap-3">
          <p>
            <span className="block font-medium">Theme</span>
            <span className="block text-sm text-muted-foreground">
              {shownTheme === 'dark' ? 'Dark' : 'Light'}
            </span>
          </p>
          <FridgeSwitch
            closed={chosenTheme === 'dark'}
            onClosedChange={(closed) => {
              setPreference(closed ? 'dark' : 'light');
            }}
          />
        </div>
        <label className="flex min-h-16 cursor-pointer items-center justify-between gap-3 font-medium">
          Match my phone
          <Switch
            checked={preference === 'system'}
            onCheckedChange={(checked) => {
              setPreference(checked ? 'system' : chosenTheme);
            }}
          />
        </label>
      </div>
    </section>
  );
};
