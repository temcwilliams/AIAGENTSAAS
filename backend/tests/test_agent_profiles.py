from app.agent_profiles import model_profiles, workload_for_tokens


def test_installed_models_are_mapped_to_plain_language_workloads():
    profiles = model_profiles(['qwen2.5:7b', 'qwen2.5:1.5b', 'qwen2.5:14b'])
    assert profiles == {
        'light': {'model': 'qwen2.5:1.5b', 'max_tokens': 512},
        'medium': {'model': 'qwen2.5:7b', 'max_tokens': 1536},
        'heavy': {'model': 'qwen2.5:14b', 'max_tokens': 4096},
    }


def test_one_installed_model_serves_every_workload_with_different_budgets():
    profiles = model_profiles(['local-model'])
    assert {profile['model'] for profile in profiles.values()} == {'local-model'}
    assert [profiles[name]['max_tokens'] for name in ('light', 'medium', 'heavy')] == [512, 1536, 4096]
    assert model_profiles([]) == {}


def test_existing_agent_token_budgets_have_stable_workload_names():
    assert workload_for_tokens(100) == 'light'
    assert workload_for_tokens(512) == 'light'
    assert workload_for_tokens(513) == 'medium'
    assert workload_for_tokens(1536) == 'medium'
    assert workload_for_tokens(1537) == 'heavy'
