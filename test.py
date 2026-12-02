# from tools.tavily_tool import tavily_search

# res = tavily_search("Best Hotels in Darjeeling")
# print(res)

# from tools.flight_tool import search_flights

# res = search_flights("Plan a 7 days Nepal trip from CCU")
# print(res)

# from backend import run_travel_agent
# user_input = input("Enter travel request: ")

# response = run_travel_agent(
#     user_input=user_input,
#     thread_id="test_user"
# )

# print("\nFINAL RESPONSE:\n")
# print(response["answer"])

# import asyncio
# from mcp_client_test import get_all_tools

# if __name__=="__main__":
#     asyncio.run(get_all_tools())

import asyncio
from mcp_client_test import get_all_tools, tavily_mcp_search

if __name__=="__main__":
    query="Latest Nes about AI"
    asyncio.run(tavily_mcp_search(query))