<script>
  import { onMount } from 'svelte';
  import Header from './components/Header.svelte';
  import Menu from './components/Menu.svelte';
  import Configuration from './components/Configuration.svelte';
  import Capture from './components/Capture.svelte';
  import Preview from './components/Preview.svelte';
  import Gallery from './components/Gallery.svelte';
  import { mountBooth } from './lib/booth.js';
  onMount(mountBooth);
</script>
<Header />
<Menu />
<Configuration />
<Capture />
<Preview />
<Gallery />
