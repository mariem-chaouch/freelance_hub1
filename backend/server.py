import sys
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

package_init = Path(__file__).resolve().parent / "app" / "__init__.py"
spec = spec_from_file_location(
    "freelancehub_app_package",
    package_init,
    submodule_search_locations=[str(package_init.parent)],
)
if spec is None or spec.loader is None:
    raise RuntimeError("Unable to load Flask application package")

module = module_from_spec(spec)
sys.modules[spec.name] = module
spec.loader.exec_module(module)
app = module.create_app()
