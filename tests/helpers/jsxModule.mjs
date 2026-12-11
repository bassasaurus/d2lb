import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const { transformSync } = require('@babel/core');

// Exercise the real presentational components and their callbacks without
// starting a native renderer. Native leaf controls are represented by names.
export function loadJsxModule(url, modules = {}, globals = {}, exportName = 'default') {
  const filename = fileURLToPath(url);
  const native = {View:'View',Pressable:'Pressable',TouchableOpacity:'TouchableOpacity',Modal:'Modal'};
  const module = {exports:{}};
  const source = transformSync(readFileSync(url,'utf8'), {
    filename, configFile:false, babelrc:false,
    plugins:[require.resolve('@babel/plugin-transform-react-jsx'),require.resolve('@babel/plugin-transform-modules-commonjs')],
  }).code;
  const local = createRequire(url);
  vm.runInNewContext(source, {...globals,module,exports:module.exports,require(name) {
    if (Object.hasOwn(modules, name)) return modules[name];
    if (name === 'react-native') return native;
    if (name === 'react') return {...local(name),useEffect:()=>{},useState:initial=>[initial,()=>{}]};
    if (name === '@expo/vector-icons') return {MaterialCommunityIcons:'Icon'};
    if (/\/ThemeProvider$/.test(name)) return {useAppTheme:() => ({colors:{danger:'red'}})};
    if (/^\.\.\/(AppText|AppTextInput|Checkbox|ApproachPicker|PlatformActionButton|FieldValueButton|FormField|FormSection)$/.test(name)) return name.split('/').at(-1);
    return local(name);
  }}, {filename});
  return exportName === null ? module.exports : module.exports[exportName];
}
export function nodes(tree) {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (!tree || typeof tree !== 'object') return [];
  return [tree,...nodes(tree.props?.children)];
}
