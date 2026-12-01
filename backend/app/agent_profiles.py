"""Plain-language agent workloads backed by models detected on the AI server."""
import re

TOKEN_BUDGETS = {'light': 512, 'medium': 1536, 'heavy': 4096}


def _parameter_size(model: str):
    matches = re.findall(r'(?<!\d)(\d+(?:\.\d+)?)\s*b(?![a-z])', model.lower())
    return float(matches[-1]) if matches else None


def model_profiles(models):
    """Map installed models to simple workloads without exposing model choice in the UI."""
    unique = list(dict.fromkeys(str(model).strip()[:100] for model in models if str(model).strip()))
    if not unique:
        return {}
    sizes = [_parameter_size(model) for model in unique]
    ranked = [model for _, model in sorted(zip(sizes, unique))] if all(size is not None for size in sizes) else unique
    selected = {
        'light': ranked[0],
        'medium': ranked[len(ranked) // 2],
        'heavy': ranked[-1],
    }
    return {name: {'model': selected[name], 'max_tokens': TOKEN_BUDGETS[name]} for name in TOKEN_BUDGETS}


def workload_for_tokens(max_tokens: int):
    if max_tokens <= TOKEN_BUDGETS['light']:
        return 'light'
    if max_tokens <= TOKEN_BUDGETS['medium']:
        return 'medium'
    return 'heavy'
