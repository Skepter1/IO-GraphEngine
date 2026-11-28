from app import app


def test_health():
    client = app.test_client()
    response = client.get("/health")
    assert response.status_code == 200
    assert response.get_json() == {"status": "ok"}


def test_layout_endpoint():
    client = app.test_client()
    response = client.post("/api/layout", json={"source": "[Start] -> [Koniec]"})
    assert response.status_code == 200
    data = response.get_json()
    assert "nodes" in data
    assert data["raw_length"] == 20