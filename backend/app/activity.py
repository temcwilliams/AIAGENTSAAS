"""Small process-local registry for currently running agent requests."""
from contextlib import contextmanager
from threading import Lock

_lock=Lock()
_active:dict[tuple[str,str],int]={}


@contextmanager
def agent_working(business_id:str,agent_id:str):
    key=(business_id,agent_id)
    with _lock:_active[key]=_active.get(key,0)+1
    try:
        yield
    finally:
        with _lock:
            remaining=_active.get(key,1)-1
            if remaining>0:_active[key]=remaining
            else:_active.pop(key,None)


def is_working(business_id:str,agent_id:str):
    with _lock:return _active.get((business_id,agent_id),0)>0
