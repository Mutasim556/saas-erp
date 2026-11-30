import { type ModuleShellConfig } from '@/types/navigation';
import { groceryShellConfig } from '../../../Modules/Grocery/resources/js/config/navigation';

export function resolveActiveModuleConfig(): ModuleShellConfig {
    return groceryShellConfig;
}
